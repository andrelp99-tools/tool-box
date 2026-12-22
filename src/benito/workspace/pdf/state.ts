// BenitoTools: stato della schermata PDF.
import {
  DocSrc,
  Edits,
  Field,
  Format,
  PageRef,
  RedactRect,
  sameLayout,
  SignPlace
} from './engine';
import { Margins, NumberOpts, WatermarkOpts } from './geometry';

export const TOOL_IDS = [
  'firma',
  'modulo',
  'filigrana',
  'numeri',
  'margini',
  'oscura',
  'bn',
  'comprimi',
  'ocr',
  'estrai',
  'password',
  'sblocca',
  'meta',
  'appiattisci',
  'ripara'
] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Strumenti che non restano "accesi": fanno qualcosa subito o danno solo un'informazione. */
export const ONE_SHOT: ToolId[] = ['estrai', 'sblocca'];
/** Strumenti che si usano su una pagina grande. */
export const ON_PAGE: ToolId[] = ['firma', 'oscura'];

export interface Opts {
  firma: {
    img: string | null;
    ratio: number;
    color: string;
    name: string;
    date: boolean;
    places: SignPlace[];
  };
  modulo: { lock: boolean };
  filigrana: WatermarkOpts;
  numeri: NumberOpts;
  margini: Margins & { pages: string };
  oscura: { rects: RedactRect[]; dpi: number };
  bn: { dpi: number };
  comprimi: { level: 'low' | 'medium' | 'high' };
  ocr: { lang: string; pages: string };
  password: { value: string; again: string };
  appiattisci: { annots: boolean };
}

export const defaultOpts = (): Opts => ({
  firma: {
    img: null,
    ratio: 3,
    color: '#0b2a7a',
    name: '',
    date: false,
    places: []
  },
  modulo: { lock: false },
  filigrana: {
    kind: 'watermark',
    text: 'COPIA',
    size: 60,
    opacity: 25,
    angle: 45,
    color: '#c62828',
    pos: 'center',
    border: true,
    pages: ''
  },
  numeri: {
    numbers: true,
    format: '{n}',
    vpos: 'bottom',
    align: 'center',
    header: '',
    footer: '',
    size: 11,
    start: 1,
    skipFirst: false,
    color: '#333333'
  },
  margini: { top: 5, bottom: 5, left: 5, right: 5, pages: '' },
  oscura: { rects: [], dpi: 150 },
  bn: { dpi: 150 },
  comprimi: { level: 'medium' },
  ocr: { lang: 'ita', pages: '' },
  password: { value: '', again: '' },
  appiattisci: { annots: false }
});

export interface State {
  /** documenti come aperti */
  orig: DocSrc[];
  /** documenti con i campi del modulo compilati */
  docs: DocSrc[];
  pages: PageRef[];
  undo: PageRef[][];
  picked: number[];
  on: ToolId[];
  sel: ToolId | null;
  opts: Opts;
  fields: Field[] | null;
  /** posizione della pagina mostrata in grande */
  big: number;
  format: Format;
  dpi: number;
  quality: number;
}

let nextId = 1;
export const newId = () => nextId++;

export const pagesOf = (docs: DocSrc[], from = 0): PageRef[] =>
  docs
    .slice(from)
    .flatMap((d, k) =>
      d.sizes.map((_, src) => ({ id: newId(), doc: from + k, src, rot: 0 }))
    );

export const freshState = (): State => ({
  orig: [],
  docs: [],
  pages: [],
  undo: [],
  picked: [],
  on: [],
  sel: null,
  opts: defaultOpts(),
  fields: null,
  big: 0,
  format: 'pdf',
  dpi: 150,
  quality: 85
});

/** Lo strumento ha tutto quello che serve per essere applicato? */
export function isReady(s: State, id: ToolId): boolean {
  const o = s.opts;
  switch (id) {
    case 'firma':
      return !!o.firma.img && o.firma.places.length > 0;
    case 'modulo':
      return !!s.fields?.length;
    case 'filigrana':
      return !!o.filigrana.text.trim();
    case 'numeri':
      return o.numeri.numbers || !!o.numeri.header || !!o.numeri.footer;
    case 'margini':
      return (
        o.margini.top + o.margini.bottom + o.margini.left + o.margini.right > 0
      );
    case 'oscura':
      return o.oscura.rects.length > 0;
    case 'password':
      return !!o.password.value && o.password.value === o.password.again;
    default:
      return !ONE_SHOT.includes(id);
  }
}

/** Modifiche attive tra quelle in `ids`, nel formato del motore. */
export function toEdits(s: State, ids: ToolId[]): Edits {
  const has = (id: ToolId) => ids.includes(id) && isReady(s, id);
  const o = s.opts;
  const e: Edits = {};
  if (has('firma'))
    e.firma = {
      img: o.firma.img!,
      ratio: o.firma.ratio,
      date: o.firma.date,
      places: o.firma.places
    };
  if (has('filigrana')) e.filigrana = o.filigrana;
  if (has('numeri')) e.numeri = o.numeri;
  if (has('margini')) e.margini = o.margini;
  if (has('oscura')) e.oscura = o.oscura;
  if (has('bn')) e.bn = o.bn;
  if (has('comprimi')) e.comprimi = o.comprimi;
  if (has('ocr')) e.ocr = o.ocr;
  if (has('password')) e.password = { value: o.password.value };
  if (has('meta')) e.meta = true;
  if (has('appiattisci')) e.appiattisci = o.appiattisci;
  if (has('ripara')) e.ripara = true;
  return e;
}

export const isDirty = (s: State) =>
  s.docs.length > 0 &&
  (s.on.length > 0 ||
    !sameLayout(s.docs, s.pages) ||
    s.pages.some((p) => p.rot));

// ---- pagine ----

const withUndo = (s: State, pages: PageRef[], picked = s.picked): State => ({
  ...s,
  undo: [...s.undo.slice(-29), s.pages],
  pages,
  picked,
  big: Math.min(s.big, pages.length - 1)
});

export type PageOp =
  | 'prev'
  | 'next'
  | 'rotate'
  | 'dup'
  | 'blank'
  | 'del'
  | 'reverse';

export function pageOp(s: State, op: PageOp): State {
  const sel = new Set(s.picked);
  const { pages } = s;
  switch (op) {
    case 'prev':
    case 'next': {
      const dir = op === 'prev' ? -1 : 1;
      const arr = [...pages];
      const order = arr.map((_, i) => (dir < 0 ? i : arr.length - 1 - i));
      for (const i of order) {
        const j = i + dir;
        if (
          sel.has(arr[i].id) &&
          j >= 0 &&
          j < arr.length &&
          !sel.has(arr[j].id)
        )
          [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return withUndo(s, arr);
    }
    case 'rotate':
      return withUndo(
        s,
        pages.map((p) =>
          sel.has(p.id) ? { ...p, rot: (p.rot + 90) % 360 } : p
        )
      );
    case 'dup':
      return withUndo(
        s,
        pages.flatMap((p) => (sel.has(p.id) ? [p, { ...p, id: newId() }] : [p]))
      );
    case 'blank':
      return withUndo(
        s,
        pages.flatMap((p) =>
          sel.has(p.id) ? [p, { id: newId(), doc: 0, src: null, rot: 0 }] : [p]
        )
      );
    case 'del': {
      const rest = pages.filter((p) => !sel.has(p.id));
      return rest.length ? withUndo(s, rest, []) : s;
    }
    case 'reverse':
      return withUndo(s, [...pages].reverse());
  }
}

export function movePage(s: State, id: number, beforeId: number): State {
  if (id === beforeId) return s;
  const from = s.pages.findIndex((p) => p.id === id);
  const to = s.pages.findIndex((p) => p.id === beforeId);
  if (from < 0 || to < 0) return s;
  const arr = [...s.pages];
  const [it] = arr.splice(from, 1);
  arr.splice(to, 0, it);
  return withUndo(s, arr);
}

export function undoPages(s: State): State {
  if (!s.undo.length) return s;
  const pages = s.undo[s.undo.length - 1];
  const ids = new Set(pages.map((p) => p.id));
  return {
    ...s,
    pages,
    undo: s.undo.slice(0, -1),
    picked: s.picked.filter((id) => ids.has(id)),
    big: Math.min(s.big, pages.length - 1)
  };
}
