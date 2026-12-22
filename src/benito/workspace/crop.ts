// BenitoTools: conti del riquadro di ritaglio, in frazioni (0-1) dell'immagine come si vede sullo schermo.
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };
export const isFull = (r: Rect) => r.w > 0.999 && r.h > 0.999;
export type Corner = 'tl' | 'tr' | 'bl' | 'br';
const MIN = 0.04;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** "4:3" → 4/3, vuoto → 0 (libere). */
export const ratioOf = (s: string) => {
  const [a, b] = s.split(':').map(Number);
  return a && b ? a / b : 0;
};
export const turnRatio = (s: string) => s.split(':').reverse().join(':');

/** Il più grande riquadro con quelle proporzioni dentro "r", con lo stesso centro. */
export function fitRatio(r: Rect, ratio: number, W: number, H: number): Rect {
  if (!ratio) return r;
  const q = (ratio * H) / W;
  const w = Math.min(r.w, r.h * q);
  const h = w / q;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/** Il riquadro segue l'immagine quando la si gira di 90° in senso orario. */
export const turnCrop = (r: Rect): Rect => ({
  x: 1 - r.y - r.h,
  y: r.x,
  w: r.h,
  h: r.w
});
export const flipCrop = (r: Rect): Rect => ({ ...r, x: 1 - r.x - r.w });

export const moveCrop = (r: Rect, dx: number, dy: number): Rect => ({
  ...r,
  x: clamp(r.x + dx, 0, 1 - r.w),
  y: clamp(r.y + dy, 0, 1 - r.h)
});

/** Trascina un angolo fino a (px, py): l'angolo opposto resta fermo. */
export function dragCorner(
  r: Rect,
  c: Corner,
  px: number,
  py: number,
  ratio: number,
  W: number,
  H: number
): Rect {
  const left = c[1] === 'l';
  const top = c[0] === 't';
  const ax = left ? r.x + r.w : r.x;
  const ay = top ? r.y + r.h : r.y;
  const maxW = left ? ax : 1 - ax;
  const maxH = top ? ay : 1 - ay;
  let w = clamp(left ? ax - px : px - ax, MIN, maxW);
  let h = clamp(top ? ay - py : py - ay, MIN, maxH);
  if (ratio) {
    const q = (ratio * H) / W;
    w = Math.min(Math.max(w, h * q), maxW, maxH * q);
    h = w / q;
  }
  return { x: left ? ax - w : ax, y: top ? ay - h : ay, w, h };
}

/** In pixel interi, mai fuori dall'immagine. */
export function cropPixels(r: Rect, W: number, H: number) {
  const x = clamp(Math.round(r.x * W), 0, W - 1);
  const y = clamp(Math.round(r.y * H), 0, H - 1);
  return {
    x,
    y,
    w: clamp(Math.round(r.w * W), 1, W - x),
    h: clamp(Math.round(r.h * H), 1, H - y)
  };
}
