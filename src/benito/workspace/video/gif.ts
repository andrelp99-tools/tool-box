// BenitoTools: GIF animata scritta sul dispositivo (omggif). Ogni fotogramma ha i suoi 256 colori.
import { GifWriter } from 'omggif';

/** Riduce un fotogramma RGBA a 256 colori (taglio mediano su 15 bit). */
export function quantize(px: Uint8ClampedArray) {
  const count = new Uint32Array(32768);
  const keyOf = (i: number) =>
    ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
  for (let i = 0; i < px.length; i += 4) count[keyOf(i)]++;
  const used: number[] = [];
  count.forEach((n, k) => n && used.push(k));
  const part = (k: number, c: number) => (k >> (10 - 5 * c)) & 31;

  interface Box {
    keys: number[];
    axis: number;
    score: number;
  }
  const boxOf = (keys: number[]): Box => {
    let n = 0;
    const lo = [31, 31, 31];
    const hi = [0, 0, 0];
    for (const k of keys) {
      n += count[k];
      for (let c = 0; c < 3; c++) {
        const v = part(k, c);
        if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v;
      }
    }
    const span = hi.map((v, c) => v - lo[c]);
    const axis = span.indexOf(Math.max(...span));
    return { keys, axis, score: span[axis] * Math.sqrt(n) };
  };
  const boxes = [boxOf(used)];
  while (boxes.length < 256) {
    let best = 0;
    boxes.forEach((b, i) => b.score > boxes[best].score && (best = i));
    const { keys, axis, score } = boxes[best];
    if (!score) break;
    keys.sort((a, b) => part(a, axis) - part(b, axis));
    const half = keys.reduce((s, k) => s + count[k], 0) / 2;
    let cut = 0;
    let sum = 0;
    while (cut < keys.length - 1 && sum < half) sum += count[keys[cut++]];
    boxes[best] = boxOf(keys.slice(0, cut));
    boxes.push(boxOf(keys.slice(cut)));
  }

  const palette = new Array<number>(256).fill(0);
  const map = new Uint8Array(32768);
  boxes.forEach(({ keys }, i) => {
    const s = [0, 0, 0];
    let n = 0;
    for (const k of keys) {
      map[k] = i;
      n += count[k];
      for (let c = 0; c < 3; c++) s[c] += part(k, c) * count[k];
    }
    // da 5 a 8 bit, così il bianco resta bianco
    const [r, g, b] = s.map((v) => Math.round((v / n) * (255 / 31)));
    palette[i] = (r << 16) | (g << 8) | b;
  });
  const index = new Uint8Array(px.length / 4);
  for (let i = 0; i < index.length; i++) index[i] = map[keyOf(i * 4)];
  return { palette, index };
}

export class GifFile {
  private buf: Uint8Array<ArrayBuffer>;
  private gif: GifWriter;
  constructor(
    private w: number,
    private h: number,
    frames: number
  ) {
    // caso peggiore: un po' più di un byte per pixel, più la tavolozza
    this.buf = new Uint8Array(1024 + frames * (w * h * 1.6 + 1024));
    this.gif = new GifWriter(this.buf as unknown as Buffer, w, h, { loop: 0 });
  }
  /** "delay" in centesimi di secondo */
  add(px: Uint8ClampedArray, delay: number) {
    const { palette, index } = quantize(px);
    this.gif.addFrame(0, 0, this.w, this.h, index as unknown as number[], {
      palette,
      delay
    });
  }
  done() {
    return this.buf.slice(0, this.gif.end());
  }
}
