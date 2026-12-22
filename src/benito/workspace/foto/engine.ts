// BenitoTools: modifiche alle foto su canvas. L'originale non cambia, si disegna tutto da capo ogni volta.
import { convertImage } from '../../convert/image';
import { canvasToBlob } from '../../pdf/lib';
import {
  cropPixels,
  fitRatio,
  flipCrop,
  FULL,
  ratioOf,
  Rect,
  turnCrop,
  turnRatio
} from '../crop';

export const EDITS = [
  'ruota',
  'ritaglia',
  'misura',
  'colori',
  'scritta',
  'comprimi',
  'sfondo'
] as const;
export type EditId = (typeof EDITS)[number];
export const FORMATS = ['jpg', 'png', 'webp'] as const;
export type Format = (typeof FORMATS)[number];

export interface Opts {
  ruota: { rot: number; flipX: boolean; flipY: boolean };
  ritaglia: { ratio: string; round: boolean; rect: Rect };
  misura: { max: number };
  colori: { lum: number; con: number; sat: number; bn: boolean };
  scritta: {
    text: string;
    size: number;
    alpha: number;
    color: string;
    pos: string;
  };
  /** peso massimo in KB, 0 = nessun limite */
  comprimi: { kb: number };
  /** lo sfondo tolto sta nella foto, qui non c'è niente da regolare */
  sfondo: object;
}
export const freshOpts = (): Opts => ({
  ruota: { rot: 0, flipX: false, flipY: false },
  ritaglia: { ratio: '', round: false, rect: FULL },
  misura: { max: 0 },
  colori: { lum: 100, con: 100, sat: 100, bn: false },
  scritta: { text: '', size: 6, alpha: 60, color: '#ffffff', pos: 'br' },
  comprimi: { kb: 0 },
  sfondo: {}
});

/** Gira tutto di 90° in senso orario come si vede: il ritaglio segue la foto. */
export function turnRight(o: Opts): Opts {
  const { rot, flipX, flipY } = o.ruota;
  const c = o.ritaglia;
  return {
    ...o,
    ruota: { rot: (rot + 90) % 360, flipX: flipY, flipY: flipX },
    ritaglia: { ...c, ratio: turnRatio(c.ratio), rect: turnCrop(c.rect) }
  };
}
export function flip(o: Opts, axis: 'x' | 'y'): Opts {
  const r = o.ritaglia.rect;
  const rect = axis === 'x' ? flipCrop(r) : { ...r, y: 1 - r.y - r.h };
  const k = axis === 'x' ? 'flipX' : 'flipY';
  return {
    ...o,
    ruota: { ...o.ruota, [k]: !o.ruota[k] },
    ritaglia: { ...o.ritaglia, rect }
  };
}

/** Misure della foto girata, prima del ritaglio. */
export const turnedSize = (img: ImageBitmap, o: Opts): [number, number] =>
  o.ruota.rot % 180 ? [img.height, img.width] : [img.width, img.height];

export interface Photo {
  file: File;
  img: ImageBitmap;
  /** copia ridotta per l'anteprima, così i cursori restano fluidi */
  small: ImageBitmap;
  /** la foto prima di togliere lo sfondo */
  before?: { img: ImageBitmap; small: ImageBitmap };
}

const PREVIEW = 1400;
async function shrink(img: ImageBitmap) {
  const k = PREVIEW / Math.max(img.width, img.height);
  return k >= 1
    ? img
    : createImageBitmap(img, {
        resizeWidth: Math.max(1, Math.round(img.width * k)),
        resizeHeight: Math.max(1, Math.round(img.height * k)),
        resizeQuality: 'medium'
      });
}

export async function openPhoto(file: File): Promise<Photo> {
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(file);
  } catch {
    // HEIC, TIFF e simili: il browser non li legge, ImageMagick sì
    img = await createImageBitmap(await convertImage(file, 'png'));
  }
  return { file, img, small: await shrink(img) };
}

/** Toglie lo sfondo (il modello si scarica al primo uso). */
export async function cutOut(
  p: Photo,
  onDownload: (part: number) => void
): Promise<Photo> {
  const { removeBackground } = await import('@imgly/background-removal');
  const c = document.createElement('canvas');
  c.width = p.img.width;
  c.height = p.img.height;
  c.getContext('2d')!.drawImage(p.img, 0, 0);
  const img = await createImageBitmap(
    await removeBackground(await canvasToBlob(c, 'image/png'), {
      progress: (key, now, all) => {
        if (/^fetch:.*model/.test(key)) onDownload(now / all);
      }
    })
  );
  return {
    ...p,
    img,
    small: await shrink(img),
    before: p.before ?? { img: p.img, small: p.small }
  };
}

/** Disegna la foto con le modifiche. "whole" la mostra intera, per scegliere il ritaglio. */
export function render(
  img: ImageBitmap,
  o: Opts,
  { limit = 0, whole = false } = {}
): HTMLCanvasElement {
  const { rot, flipX, flipY } = o.ruota;
  const [W, H] = turnedSize(img, o);
  const { ratio, rect, round } = o.ritaglia;
  // con più foto di misure diverse le proporzioni valgono per tutte
  const { x, y, w, h } = whole
    ? { x: 0, y: 0, w: W, h: H }
    : cropPixels(fitRatio(rect, ratioOf(ratio), W, H), W, H);
  let k = 1;
  if (o.misura.max > 0) k = Math.min(1, o.misura.max / Math.max(w, h));
  if (limit) k = Math.min(k, limit / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * k));
  cv.height = Math.max(1, Math.round(h * k));
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const { lum, con, sat, bn } = o.colori;
  ctx.filter = `brightness(${lum}%) contrast(${con}%) saturate(${
    bn ? 0 : sat
  }%)`;
  ctx.scale(k, k);
  ctx.translate(W / 2 - x, H / 2 - y);
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = 'none';
  const s = o.scritta;
  if (round && !whole) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath();
    ctx.ellipse(
      cv.width / 2,
      cv.height / 2,
      cv.width / 2,
      cv.height / 2,
      0,
      0,
      7
    );
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (s.text.trim() && !whole) {
    const px = (Math.min(cv.width, cv.height) * s.size) / 100;
    ctx.font = `700 ${px}px "Onest Variable", sans-serif`;
    ctx.globalAlpha = s.alpha / 100;
    ctx.fillStyle = s.color;
    ctx.textBaseline = 'middle';
    ctx.textAlign =
      s.pos === 'c' ? 'center' : s.pos[1] === 'l' ? 'left' : 'right';
    const tx =
      s.pos === 'c' ? cv.width / 2 : s.pos[1] === 'l' ? px : cv.width - px;
    const ty =
      s.pos === 'c' ? cv.height / 2 : s.pos[0] === 't' ? px : cv.height - px;
    ctx.fillText(s.text, tx, ty, cv.width - px * 2);
  }
  return cv;
}

export async function exportPhoto(
  file: File,
  img: ImageBitmap,
  o: Opts,
  format: Format,
  quality: number
): Promise<File> {
  let cv = render(img, o);
  if (format === 'jpg') {
    // il JPG non ha trasparenza: sfondo bianco
    const bg = document.createElement('canvas');
    bg.width = cv.width;
    bg.height = cv.height;
    const ctx = bg.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, bg.width, bg.height);
    ctx.drawImage(cv, 0, 0);
    cv = bg;
  }
  const type = `image/${format === 'jpg' ? 'jpeg' : format}`;
  const blob = await encode(cv, type, quality / 100, o.comprimi.kb * 1024);
  return new File(
    [blob],
    `${file.name.replace(/\.[^.]+$/, '')}-modificata.${format}`,
    { type }
  );
}

/** Abbassa prima la qualità, poi le misure, finché il file sta nel peso chiesto. */
async function encode(
  cv: HTMLCanvasElement,
  type: string,
  quality: number,
  max: number
): Promise<Blob> {
  let blob = await canvasToBlob(cv, type, quality);
  if (!max) return blob;
  for (let round = 0; blob.size > max && round < 12; round++) {
    if (type !== 'image/png')
      for (const q of [0.8, 0.65, 0.5])
        if (q < quality && blob.size > max)
          blob = await canvasToBlob(cv, type, q);
    if (blob.size <= max) break;
    const k = Math.min(0.9, Math.max(0.4, Math.sqrt(max / blob.size)));
    const next = document.createElement('canvas');
    next.width = Math.max(1, Math.round(cv.width * k));
    next.height = Math.max(1, Math.round(cv.height * k));
    const ctx = next.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, 0, 0, next.width, next.height);
    cv = next;
    blob = await canvasToBlob(cv, type, quality);
  }
  return blob;
}
