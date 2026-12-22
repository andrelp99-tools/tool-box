// BenitoTools: applica in un colpo solo tutte le modifiche scelte nella schermata PDF.
import {
  degrees,
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFName,
  PDFOptionList,
  PDFPage,
  PDFRadioGroup,
  PDFRef,
  PDFTextField,
  rgb,
  StandardFonts
} from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  canvasToBlob,
  openPdfjs,
  parseRanges,
  pdfFile,
  renderPage,
  runQpdf
} from '../../pdf/lib';
import { hexToRgb01 } from '../../pdf/ColorField';
import { clearPages, rasterizePdf } from '../../pdf/rasterize';
import {
  cropBox,
  FracRect,
  Margins,
  Measure,
  NumberOpts,
  numberPrims,
  Prim,
  toUser,
  viewSize,
  WatermarkOpts,
  watermarkPrims
} from './geometry';
import { gsCompress } from './gs';

// ---- documenti e pagine ----

export interface DocSrc {
  name: string;
  /** byte senza password, con i campi del modulo già compilati */
  bytes: Uint8Array;
  pdf: PDFDocumentProxy;
  /** dimensioni a vista (punti) e rotazione propria di ogni pagina */
  sizes: { w: number; h: number; rot: number }[];
  wasLocked: boolean;
}

export interface PageRef {
  id: number;
  doc: number;
  /** null = pagina bianca */
  src: number | null;
  /** rotazione aggiunta dall'utente */
  rot: number;
}

export type Field = { doc: number; name: string } & (
  | { kind: 'text'; value: string; multiline: boolean }
  | { kind: 'check'; value: boolean }
  | { kind: 'choice'; value: string; options: string[] }
);

export interface SignPlace {
  id: number;
  page: number; // id della pagina
  /** rotazione (utente) della pagina quando è stata messa la firma: x, y, w valgono in quella vista */
  rot: number;
  x: number;
  y: number;
  w: number;
}

export interface RedactRect extends FracRect {
  page: number; // id della pagina; frazioni nella vista senza rotazione utente
}

export interface Edits {
  firma?: { img: string; ratio: number; date: boolean; places: SignPlace[] };
  filigrana?: WatermarkOpts;
  numeri?: NumberOpts;
  margini?: Margins & { pages: string };
  oscura?: { rects: RedactRect[]; dpi: number };
  bn?: { dpi: number };
  comprimi?: { level: 'low' | 'medium' | 'high' };
  ocr?: { lang: string; pages: string };
  password?: { value: string };
  meta?: boolean;
  appiattisci?: { annots: boolean };
  ripara?: boolean;
}

export type Stage =
  | 'pages'
  | 'redact'
  | 'gray'
  | 'flatten'
  | 'ocr'
  | 'compress'
  | 'finish'
  | 'convert'
  | 'download';
export type Progress = (stage: Stage, i?: number, n?: number) => void;

export class NeedPasswordError extends Error {}
export class NoTextError extends Error {}
export class NoImagesError extends Error {}

const isPasswordError = (e: unknown) =>
  (e as Error)?.name === 'PasswordException';

async function canLoad(bytes: Uint8Array) {
  try {
    return (
      await PDFDocument.load(bytes, { updateMetadata: false })
    ).getPageCount() > 0
      ? 'ok'
      : 'broken';
  } catch (e) {
    // pdf-lib è compilata in ES5: instanceof non riconosce le sue classi di errore
    return /encrypted/i.test((e as Error)?.message) ? 'locked' : 'broken';
  }
}

async function docFrom(
  name: string,
  bytes: Uint8Array,
  wasLocked: boolean
): Promise<DocSrc> {
  const pdf = await openPdfjs(new Blob([bytes as Uint8Array<ArrayBuffer>]));
  const sizes: DocSrc['sizes'] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const v = page.getViewport({ scale: 1 });
    sizes.push({ w: v.width, h: v.height, rot: page.rotate });
  }
  return { name, bytes, pdf, sizes, wasLocked };
}

/** qpdf ricostruisce l'indice; se non basta, pdf-lib riscrive gli oggetti che riesce a leggere. */
async function repair(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const fixed = new Uint8Array(await runQpdf(bytes, ['{in}', '{out}']));
    if ((await canLoad(fixed)) === 'ok') return fixed;
  } catch {
    /* si prova con pdf-lib */
  }
  return new Uint8Array(await (await load(bytes)).save());
}

/** Apre un PDF: toglie la protezione e, se è rovinato, prova a ripararlo. */
export async function openDoc(file: File, password = ''): Promise<DocSrc> {
  let bytes = new Uint8Array(await file.arrayBuffer());
  let state = await canLoad(bytes);
  const locked = state === 'locked';
  if (locked) {
    try {
      bytes = new Uint8Array(
        await runQpdf(bytes, [
          `--password=${password}`,
          '--decrypt',
          '{in}',
          '{out}'
        ])
      );
    } catch {
      throw new NeedPasswordError();
    }
    state = await canLoad(bytes);
  }
  if (state === 'ok') {
    try {
      return await docFrom(file.name, bytes, locked);
    } catch (e) {
      if (isPasswordError(e)) throw new NeedPasswordError();
      // pdf-lib lo apre ma pdf.js no: si prova a ripararlo
    }
  }
  bytes = await repair(bytes);
  return docFrom(file.name, bytes, locked);
}

/** Una foto diventa un PDF di una pagina (larga come un A4). */
export async function imageToPdf(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const doc = await PDFDocument.create();
  const jpg = await doc.embedJpg(await (await canvasToBlob(c)).arrayBuffer());
  const w = 595;
  const h = (w * c.height) / c.width;
  doc.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h });
  return pdfFile(await doc.save(), file.name.replace(/\.[^.]+$/, '') + '.pdf');
}

// ---- moduli ----

export async function readFields(docs: DocSrc[]): Promise<Field[]> {
  const out: Field[] = [];
  for (const [doc, d] of docs.entries()) {
    try {
      const form = (
        await PDFDocument.load(d.bytes, { updateMetadata: false })
      ).getForm();
      for (const f of form.getFields()) {
        const base = { doc, name: f.getName() };
        if (f instanceof PDFTextField)
          out.push({
            ...base,
            kind: 'text',
            value: f.getText() ?? '',
            multiline: f.isMultiline()
          });
        else if (f instanceof PDFCheckBox)
          out.push({ ...base, kind: 'check', value: f.isChecked() });
        else if (f instanceof PDFDropdown || f instanceof PDFOptionList)
          out.push({
            ...base,
            kind: 'choice',
            value: f.getSelected()[0] ?? '',
            options: f.getOptions()
          });
        else if (f instanceof PDFRadioGroup)
          out.push({
            ...base,
            kind: 'choice',
            value: f.getSelected() ?? '',
            options: f.getOptions()
          });
      }
    } catch {
      /* modulo illeggibile: come se non ci fosse */
    }
  }
  return out;
}

/** Scrive i valori nei campi e riapre il documento (l'anteprima li mostra subito). */
export async function fillDoc(
  src: DocSrc,
  fields: Field[],
  lock: boolean
): Promise<DocSrc> {
  const doc = await PDFDocument.load(src.bytes, { updateMetadata: false });
  const form = doc.getForm();
  for (const f of fields) {
    const field = form.getField(f.name);
    if (f.kind === 'text' && field instanceof PDFTextField)
      field.setText(f.value);
    else if (f.kind === 'check' && field instanceof PDFCheckBox)
      f.value ? field.check() : field.uncheck();
    else if (
      f.kind === 'choice' &&
      f.value &&
      (field instanceof PDFDropdown ||
        field instanceof PDFOptionList ||
        field instanceof PDFRadioGroup)
    )
      field.select(f.value);
  }
  if (lock) flattenForm(doc);
  return docFrom(src.name, await doc.save(), src.wasLocked);
}

// ---- disegno ----

/** Misura del testo con i font standard del PDF (serve anche all'anteprima). */
export async function makeMeasure(): Promise<Measure> {
  const doc = await PDFDocument.create();
  const fonts = [
    await doc.embedFont(StandardFonts.Helvetica),
    await doc.embedFont(StandardFonts.HelveticaBold)
  ];
  return (t, size, bold) =>
    fonts[+bold].widthOfTextAtSize(encodable(t, fonts[+bold]), size);
}

/** I font standard non hanno emoji e alfabeti non latini: quei caratteri diventano "?". */
function encodable(text: string, font: PDFFont) {
  return [...text]
    .map((ch) => {
      try {
        font.encodeText(ch);
        return ch;
      } catch {
        return '?';
      }
    })
    .join('');
}

function drawPrims(page: PDFPage, prims: Prim[], fonts: PDFFont[]) {
  const box = page.getCropBox();
  const rot = page.getRotation().angle;
  for (const p of prims) {
    const c = hexToRgb01(p.color);
    const color = rgb(c.r, c.g, c.b);
    const at = {
      ...toUser(p.x, p.y, box, rot),
      rotate: degrees(p.angle + rot)
    };
    if (p.k === 'text') {
      const font = fonts[+p.bold];
      page.drawText(encodable(p.text, font), {
        ...at,
        size: p.size,
        font,
        color,
        opacity: p.opacity
      });
    } else
      page.drawRectangle({
        ...at,
        width: p.width,
        height: p.height,
        borderColor: color,
        borderWidth: p.stroke,
        borderOpacity: p.opacity
      });
  }
}

// ---- costruzione del PDF ----

/** True se le pagine sono quelle del file originale, nello stesso ordine. */
export function sameLayout(docs: DocSrc[], pages: PageRef[]) {
  return (
    docs.length === 1 &&
    pages.length === docs[0].sizes.length &&
    pages.every((p, i) => p.doc === 0 && p.src === i)
  );
}

/** flatten() di pdf-lib lascia nelle pagine riferimenti a campi che non esistono più. */
function flattenForm(doc: PDFDocument) {
  doc.getForm().flatten();
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--)
      if (!annots.lookup(i)) annots.remove(i);
  }
}

async function assemble(
  docs: DocSrc[],
  pages: PageRef[]
): Promise<PDFDocument> {
  // Se l'ordine non cambia si lavora sul file originale: restano segnalibri, moduli e link.
  if (sameLayout(docs, pages))
    return PDFDocument.load(docs[0].bytes, { updateMetadata: false });

  const out = await PDFDocument.create();
  const placed = new Map<PageRef, PDFPage>();
  for (const [d, src] of docs.entries()) {
    const mine = pages.filter((p) => p.doc === d && p.src !== null);
    if (!mine.length) continue;
    let from = await PDFDocument.load(src.bytes, { updateMetadata: false });
    try {
      // copiando le pagine il modulo si perde: i valori vengono fissati sulla pagina
      if (from.getForm().getFields().length) flattenForm(from);
    } catch {
      from = await PDFDocument.load(src.bytes, { updateMetadata: false });
    }
    // Un link interno può trascinarsi dietro una pagina eliminata: prima si svuota.
    const used = new Set(mine.map((p) => p.src));
    clearPages(from, (i) => !used.has(i));
    // Una pagina ripetuta va copiata a parte, altrimenti le due copie condividono il contenuto.
    const rounds: PageRef[][] = [];
    const times = new Map<number, number>();
    for (const p of mine) {
      const k = times.get(p.src!) ?? 0;
      times.set(p.src!, k + 1);
      (rounds[k] ??= []).push(p);
    }
    for (const list of rounds) {
      const copies = await out.copyPages(
        from,
        list.map((p) => p.src!)
      );
      list.forEach((p, i) => placed.set(p, copies[i]));
    }
  }
  const s = docs[0]?.sizes[0];
  const blank: [number, number] = s ? [s.w, s.h] : [595, 842];
  for (const p of pages) {
    const copy = placed.get(p);
    if (copy) out.addPage(copy);
    else out.addPage(blank);
  }
  return out;
}

const load = (bytes: Uint8Array) =>
  PDFDocument.load(bytes, { updateMetadata: false });
const asFile = (bytes: Uint8Array) => pdfFile(bytes, 'pagina.pdf');

export interface BuildInput {
  docs: DocSrc[];
  pages: PageRef[];
  edits: Edits;
}

/** Ordine fisso: prima ciò che dipende dalle posizioni segnate a mano, poi le scritte, infine il file. */
export async function buildPdf(
  { docs, pages, edits: e }: BuildInput,
  progress: Progress
): Promise<Uint8Array> {
  progress('pages');
  let doc = await assemble(docs, pages);

  const rects = (e.oscura?.rects ?? []).filter((r) =>
    pages.some((p) => p.id === r.page)
  );
  if (rects.length) {
    const byIndex = new Map<number, RedactRect[]>();
    pages.forEach((p, i) => {
      const mine = rects.filter((r) => r.page === p.id);
      if (mine.length) byIndex.set(i, mine);
    });
    doc = await load(
      await rasterizePdf(asFile(await doc.save()), {
        dpi: e.oscura!.dpi,
        pages: new Set(byIndex.keys()),
        onProgress: (i, n) => progress('redact', i, n),
        draw: (ctx, i) => {
          ctx.fillStyle = '#000';
          const { width: W, height: H } = ctx.canvas;
          for (const r of byIndex.get(i) ?? [])
            ctx.fillRect(r.x * W - 1, r.y * H - 1, r.w * W + 2, r.h * H + 2);
        }
      })
    );
  }

  const fonts =
    e.firma || e.filigrana || e.numeri
      ? [
          await doc.embedFont(StandardFonts.Helvetica),
          await doc.embedFont(StandardFonts.HelveticaBold)
        ]
      : [];
  const measure: Measure = (t, size, bold) =>
    fonts[+bold].widthOfTextAtSize(encodable(t, fonts[+bold]), size);
  const today = new Date().toLocaleDateString();

  if (e.firma?.places.length) {
    const png = await doc.embedPng(e.firma.img);
    pages.forEach((ref, i) => {
      for (const s of e.firma!.places.filter((q) => q.page === ref.id)) {
        const page = doc.getPage(i);
        const box = page.getCropBox();
        const rot = page.getRotation().angle + s.rot;
        const [W, H] = viewSize(box.width, box.height, rot);
        const w = s.w * W;
        const h = w / e.firma!.ratio;
        const x = s.x * W;
        const y = H - s.y * H - h;
        page.drawImage(png, {
          ...toUser(x, y, box, rot),
          width: w,
          height: h,
          rotate: degrees(rot)
        });
        if (e.firma!.date)
          page.drawText(today, {
            ...toUser(x, y - 12, box, rot),
            size: 9,
            font: fonts[0],
            color: rgb(0.2, 0.2, 0.2),
            rotate: degrees(rot)
          });
      }
    });
  }

  const n = doc.getPageCount();
  const cropIdx = e.margini && new Set(parseRanges(e.margini.pages, n));
  const wmIdx = e.filigrana && new Set(parseRanges(e.filigrana.pages, n));
  doc.getPages().forEach((page, i) => {
    if (pages[i].rot)
      page.setRotation(
        degrees((page.getRotation().angle + pages[i].rot) % 360)
      );
    const rot = page.getRotation().angle;
    if (cropIdx?.has(i)) {
      const b = cropBox(page.getCropBox(), rot, e.margini!);
      page.setCropBox(b.x, b.y, b.width, b.height);
      page.setMediaBox(b.x, b.y, b.width, b.height);
    }
    const box = page.getCropBox();
    const [W, H] = viewSize(box.width, box.height, rot);
    if (wmIdx?.has(i))
      drawPrims(page, watermarkPrims(e.filigrana!, W, H, measure), fonts);
    if (e.numeri)
      drawPrims(page, numberPrims(e.numeri, W, H, i, n, today, measure), fonts);
  });

  if (e.appiattisci) {
    try {
      flattenForm(doc);
    } catch {
      /* nessun modulo */
    }
  }
  if (e.bn || e.appiattisci?.annots) {
    const stage = e.bn ? 'gray' : 'flatten';
    doc = await load(
      await rasterizePdf(asFile(await doc.save()), {
        dpi: e.bn?.dpi ?? 150,
        grayscale: !!e.bn,
        onProgress: (i, tot) => progress(stage, i, tot)
      })
    );
  }

  if (e.ocr) doc = await addOcr(doc, e.ocr, progress);

  let bytes: Uint8Array = await doc.save();

  if (e.comprimi) {
    progress('compress');
    const small = await gsCompress(bytes, e.comprimi.level);
    // a volte il file "compresso" pesa di più: in quel caso resta l'altro
    if (
      small.length > 500 &&
      small.length < bytes.length &&
      (await canLoad(small)) === 'ok'
    )
      bytes = small;
  }
  progress('finish');
  if (e.meta) bytes = await stripMetadata(bytes);
  if (e.ripara)
    bytes = await runQpdf(bytes, [
      '{in}',
      '--object-streams=generate',
      '{out}'
    ]);
  if (e.password?.value) {
    const pw = e.password.value;
    bytes = await runQpdf(bytes, [
      '--encrypt',
      pw,
      pw,
      '256',
      '--',
      '{in}',
      '{out}'
    ]);
  }
  return bytes;
}

async function addOcr(
  doc: PDFDocument,
  o: NonNullable<Edits['ocr']>,
  progress: Progress
) {
  progress('download');
  const pdf = await openPdfjs(asFile(await doc.save()));
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(o.lang);
  try {
    const idx = parseRanges(o.pages, pdf.numPages);
    for (const [k, i] of idx.entries()) {
      progress('ocr', k + 1, idx.length);
      const canvas = await renderPage(pdf, i + 1, 200 / 72);
      const { data } = await worker.recognize(
        canvas,
        { pdfTextOnly: true },
        { text: true, pdf: true }
      );
      canvas.width = canvas.height = 1;
      if (!data.pdf) continue;
      const [layer] = await doc.embedPdf(
        await PDFDocument.load(new Uint8Array(data.pdf)),
        [0]
      );
      const page = doc.getPage(i);
      const box = page.getCropBox();
      const rot = page.getRotation().angle;
      const [width, height] = viewSize(box.width, box.height, rot);
      page.drawPage(layer, {
        ...toUser(0, 0, box, rot),
        width,
        height,
        rotate: degrees(rot)
      });
    }
  } finally {
    await worker.terminate();
  }
  return doc;
}

export async function stripMetadata(bytes: Uint8Array) {
  const doc = await load(bytes);
  // Non basta togliere il riferimento: pdf-lib riscrive anche gli oggetti rimasti orfani.
  const drop = (ref: unknown) =>
    ref instanceof PDFRef && doc.context.delete(ref);
  drop(doc.context.trailerInfo.Info);
  doc.context.trailerInfo.Info = undefined;
  for (const node of [doc.catalog, ...doc.getPages().map((p) => p.node)]) {
    drop(node.get(PDFName.of('Metadata')));
    node.delete(PDFName.of('Metadata'));
  }
  return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
}

export async function readMetadata(bytes: Uint8Array) {
  const d = await load(bytes);
  return {
    title: d.getTitle(),
    author: d.getAuthor(),
    subject: d.getSubject(),
    keywords: d.getKeywords(),
    creator: d.getCreator(),
    producer: d.getProducer(),
    created: d.getCreationDate()?.toLocaleString(),
    modified: d.getModificationDate()?.toLocaleString()
  };
}

// ---- salva come ----

export const FORMATS = [
  'pdf',
  'docx',
  'xlsx',
  'csv',
  'jpg',
  'png',
  'webp',
  'txt',
  'md',
  'html',
  'epub'
] as const;
export type Format = (typeof FORMATS)[number];
export const IMAGE_FORMATS: Format[] = ['jpg', 'png', 'webp'];
export const ENGINE_FORMATS: Format[] = ['docx', 'xlsx', 'csv', 'md', 'html'];

/** Modifiche che non hanno senso in un formato (es. la password in un Word). */
export function ignoredFor(format: Format): (keyof Edits)[] {
  if (format === 'pdf') return [];
  if (IMAGE_FORMATS.includes(format))
    return ['comprimi', 'password', 'ocr', 'meta', 'ripara'];
  // qui serve il testo: trasformare le pagine in immagini lo cancellerebbe
  return ['comprimi', 'password', 'meta', 'ripara', 'bn', 'appiattisci'];
}

async function pdfText(bytes: Uint8Array, pageLabel: string) {
  const pdf = await openPdfjs(asFile(bytes));
  const parts: string[] = [];
  let found = false;
  for (let i = 1; i <= pdf.numPages; i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent();
    let text = '';
    let lastY: number | null = null;
    for (const item of items as any[]) {
      if (!('str' in item)) continue;
      const y = item.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2 && !text.endsWith('\n'))
        text += '\n';
      text += item.str + (item.hasEOL ? '\n' : '');
      lastY = y;
    }
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    found ||= !!text;
    parts.push(`--- ${pageLabel} ${i} ---\n${text}`);
  }
  if (!found) throw new NoTextError();
  return parts.join('\n\n');
}

export async function exportAs(
  input: BuildInput,
  format: Format,
  opts: { base: string; pageLabel: string; dpi: number; quality: number },
  progress: Progress
): Promise<File[]> {
  const edits = { ...input.edits };
  for (const k of ignoredFor(format)) delete edits[k];
  const bytes = await buildPdf({ ...input, edits }, progress);
  const file = pdfFile(bytes, `${opts.base}.pdf`);
  if (format === 'pdf') return [file];

  if (IMAGE_FORMATS.includes(format)) {
    const pdf = await openPdfjs(file);
    const type = format === 'jpg' ? 'image/jpeg' : `image/${format}`;
    const out: File[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      progress('convert', i, pdf.numPages);
      const c = await renderPage(pdf, i, opts.dpi / 72);
      const blob = await canvasToBlob(c, type, opts.quality / 100);
      const suffix = pdf.numPages > 1 ? `-${String(i).padStart(3, '0')}` : '';
      out.push(new File([blob], `${opts.base}${suffix}.${format}`, { type }));
      c.width = c.height = 1;
    }
    return out;
  }

  progress('convert');
  if (format === 'txt')
    return [
      new File([await pdfText(bytes, opts.pageLabel)], `${opts.base}.txt`, {
        type: 'text/plain'
      })
    ];
  if (format === 'epub') {
    const { convertPdfToEpub } = await import(
      '../../../pages/tools/pdf/pdf-to-epub/service'
    );
    return [await convertPdfToEpub(file)];
  }
  const { pymupdfConvert } = await import('../../docs/pymupdf');
  return [await pymupdfConvert(file, format, (s) => progress(s))];
}

export async function extractImages(
  input: BuildInput,
  base: string,
  progress: Progress
): Promise<File[]> {
  const bytes = await buildPdf({ ...input, edits: {} }, progress);
  const { processPDF } = await import(
    '../../../pages/tools/pdf/extract-images-from-pdf/service'
  );
  const r = await processPDF(pdfFile(bytes, `${base}.pdf`));
  if (!r?.extractedImages.length) throw new NoImagesError();
  return r.extractedImages;
}
