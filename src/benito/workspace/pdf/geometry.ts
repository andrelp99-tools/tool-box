// BenitoTools: geometria delle pagine PDF e disegni (filigrana, numeri).
// Gli stessi "disegni" servono all'anteprima (SVG) e al PDF finale, così coincidono.
// Coordinate "a vista": pagina come la vedi, origine in basso a sinistra, in punti.

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Prim =
  | {
      k: 'text';
      x: number;
      y: number;
      size: number;
      angle: number;
      text: string;
      width: number;
      color: string;
      opacity: number;
      bold: boolean;
    }
  | {
      k: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      angle: number;
      stroke: number;
      color: string;
      opacity: number;
    };

export const normRot = (r: number) =>
  (((Math.round(r / 90) * 90) % 360) + 360) % 360;

/** Larghezza e altezza a vista di una pagina ruotata. */
export function viewSize(w: number, h: number, rot: number): [number, number] {
  return normRot(rot) % 180 ? [h, w] : [w, h];
}

/** Da coordinate a vista a coordinate interne della pagina (che ha riquadro `box` e rotazione `rot`). */
export function toUser(x: number, y: number, box: Rect, rot: number) {
  switch (normRot(rot)) {
    case 90:
      return { x: box.x + box.width - y, y: box.y + x };
    case 180:
      return { x: box.x + box.width - x, y: box.y + box.height - y };
    case 270:
      return { x: box.x + y, y: box.y + box.height - x };
    default:
      return { x: box.x + x, y: box.y + y };
  }
}

/** Sposta un punto (frazioni 0..1, y verso il basso) quando la pagina gira di `delta` gradi in senso orario. */
export function turnPoint(x: number, y: number, delta: number) {
  switch (normRot(delta)) {
    case 90:
      return { x: 1 - y, y: x };
    case 180:
      return { x: 1 - x, y: 1 - y };
    case 270:
      return { x: y, y: 1 - x };
    default:
      return { x, y };
  }
}

export interface FracRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function turnRect(r: FracRect, delta: number): FracRect {
  const a = turnPoint(r.x, r.y, delta);
  const b = turnPoint(r.x + r.w, r.y + r.h, delta);
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y)
  };
}

/** transform SVG che gira un disegno largo w e alto h di `delta` gradi restando nell'origine. */
export function svgTurn(w: number, h: number, delta: number) {
  switch (normRot(delta)) {
    case 90:
      return `translate(${h} 0) rotate(90)`;
    case 180:
      return `translate(${w} ${h}) rotate(180)`;
    case 270:
      return `translate(0 ${w}) rotate(270)`;
    default:
      return '';
  }
}

export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Riquadro interno che resta dopo aver tagliato i margini (percentuali, a vista). */
export function cropBox(box: Rect, rot: number, m: Margins): Rect {
  const [W, H] = viewSize(box.width, box.height, rot);
  const a = toUser((W * m.left) / 100, (H * m.bottom) / 100, box, rot);
  const b = toUser(W * (1 - m.right / 100), H * (1 - m.top / 100), box, rot);
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y)
  };
}

export type Measure = (text: string, size: number, bold: boolean) => number;

export interface WatermarkOpts {
  kind: 'watermark' | 'stamp';
  text: string;
  size: number;
  opacity: number;
  angle: number;
  color: string;
  pos: 'center' | 'tl' | 'tr' | 'bl' | 'br';
  border: boolean;
  pages: string;
}

export function watermarkPrims(
  o: WatermarkOpts,
  W: number,
  H: number,
  measure: Measure
): Prim[] {
  const { size, angle, color } = o;
  const opacity = o.opacity / 100;
  const lines = o.text.split('\n');
  const lh = size * 1.15;
  const tw = Math.max(...lines.map((l) => measure(l, size, true)));
  const th = lh * lines.length;
  const pad = size * 0.4;
  const m = 30;
  const cx =
    o.pos === 'center'
      ? W / 2
      : o.pos.endsWith('l')
        ? m + tw / 2 + pad
        : W - m - tw / 2 - pad;
  const cy =
    o.pos === 'center'
      ? H / 2
      : o.pos.startsWith('t')
        ? H - m - th / 2 - pad
        : m + th / 2 + pad;
  const rad = (angle * Math.PI) / 180;
  const at = (dx: number, dy: number) => ({
    x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
    y: cy + dx * Math.sin(rad) + dy * Math.cos(rad)
  });
  const out: Prim[] = lines.map((text, k) => {
    const width = measure(text, size, true);
    return {
      k: 'text',
      ...at(-width / 2, th / 2 - lh * (k + 1) + size * 0.2),
      size,
      angle,
      text,
      width,
      color,
      opacity,
      bold: true
    };
  });
  if (o.kind === 'stamp' && o.border)
    out.push({
      k: 'rect',
      ...at(-tw / 2 - pad, -th / 2 - pad / 2),
      width: tw + 2 * pad,
      height: th + pad,
      angle,
      stroke: Math.max(1.5, size / 10),
      color,
      opacity
    });
  return out;
}

export interface NumberOpts {
  numbers: boolean;
  format: string;
  vpos: 'top' | 'bottom';
  align: 'left' | 'center' | 'right';
  header: string;
  footer: string;
  size: number;
  start: number;
  skipFirst: boolean;
  color: string;
}

export function numberPrims(
  o: NumberOpts,
  W: number,
  H: number,
  index: number,
  pageCount: number,
  date: string,
  measure: Measure
): Prim[] {
  if (o.skipFirst && index === 0) return [];
  const total = pageCount - (o.skipFirst ? 1 : 0) + (o.start - 1);
  const n = index + o.start - (o.skipFirst ? 1 : 0);
  const fill = (t: string) =>
    t
      .replace(/\{n\}/g, String(n))
      .replace(/\{N\}/g, String(total))
      .replace(/\{data\}/g, date);
  const margin = Math.max(18, o.size * 1.8);
  const out: Prim[] = [];
  const put = (
    raw: string,
    vpos: 'top' | 'bottom',
    align: NumberOpts['align']
  ) => {
    const text = fill(raw);
    if (!text) return;
    const width = measure(text, o.size, false);
    out.push({
      k: 'text',
      x:
        align === 'left'
          ? margin
          : align === 'right'
            ? W - margin - width
            : (W - width) / 2,
      y: vpos === 'top' ? H - margin : margin - o.size * 0.3,
      size: o.size,
      angle: 0,
      text,
      width,
      color: o.color,
      opacity: 1,
      bold: false
    });
  };
  // se il numero occupa già il centro, il testo va a sinistra
  const side = (v: 'top' | 'bottom') =>
    o.numbers && o.vpos === v && o.align === 'center' ? 'left' : 'center';
  put(o.header, 'top', side('top'));
  put(o.footer, 'bottom', side('bottom'));
  if (o.numbers) put(o.format, o.vpos, o.align);
  return out;
}
