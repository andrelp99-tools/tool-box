// BenitoTools: modifiche alle foto su canvas. L'originale non cambia, si disegna tutto da capo ogni volta.
import { canvasToBlob } from '../../pdf/lib';

export const EDITS = [
  'ruota',
  'ritaglia',
  'misura',
  'colori',
  'scritta'
] as const;
export type EditId = (typeof EDITS)[number];
export const FORMATS = ['jpg', 'png', 'webp'] as const;
export type Format = (typeof FORMATS)[number];

export interface Opts {
  ruota: { rot: number; flipX: boolean; flipY: boolean };
  ritaglia: { ratio: string; l: number; t: number; r: number; b: number };
  misura: { max: number };
  colori: { lum: number; con: number; sat: number; bn: boolean };
  scritta: {
    text: string;
    size: number;
    alpha: number;
    color: string;
    pos: string;
  };
}
export const freshOpts = (): Opts => ({
  ruota: { rot: 0, flipX: false, flipY: false },
  ritaglia: { ratio: '', l: 0, t: 0, r: 0, b: 0 },
  misura: { max: 0 },
  colori: { lum: 100, con: 100, sat: 100, bn: false },
  scritta: { text: '', size: 6, alpha: 60, color: '#ffffff', pos: 'br' }
});

/** Disegna la foto con le modifiche. "limit" riduce il lato lungo (anteprima). */
export function render(
  img: ImageBitmap,
  o: Opts,
  limit = 0
): HTMLCanvasElement {
  const { rot, flipX, flipY } = o.ruota;
  const turned = rot % 180 !== 0;
  const W = turned ? img.height : img.width;
  const H = turned ? img.width : img.height;
  const c = o.ritaglia;
  let x = (W * c.l) / 100;
  let y = (H * c.t) / 100;
  let w = Math.max(1, W * (1 - (c.l + c.r) / 100));
  let h = Math.max(1, H * (1 - (c.t + c.b) / 100));
  if (c.ratio) {
    const [a, b] = c.ratio.split(':').map(Number);
    const r = a / b;
    if (w / h > r) {
      x += (w - h * r) / 2;
      w = h * r;
    } else {
      y += (h - w / r) / 2;
      h = w / r;
    }
  }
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
  if (s.text.trim()) {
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
  const blob = await canvasToBlob(cv, type, quality / 100);
  return new File(
    [blob],
    `${file.name.replace(/\.[^.]+$/, '')}-modificata.${format}`,
    { type }
  );
}
