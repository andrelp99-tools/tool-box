import { GifReader } from 'omggif';
import { describe, expect, it } from 'vitest';
import { GifFile } from './gif';

const frame = (w: number, h: number, f: (i: number) => number[]) =>
  Uint8ClampedArray.from(
    Array.from({ length: w * h }, (_, i) => [...f(i), 255]).flat()
  );

describe('gif', () => {
  it('scrive fotogrammi che si rileggono con i colori giusti', () => {
    const gif = new GifFile(40, 30, 2);
    gif.add(
      frame(40, 30, (i) => (i % 40 < 20 ? [255, 0, 0] : [255, 255, 255])),
      10
    );
    gif.add(
      frame(40, 30, (i) => [(i * 7) % 256, (i * 13) % 256, (i * 29) % 256]),
      10
    );
    const r = new GifReader(gif.done() as unknown as Buffer);
    expect([r.width, r.height, r.numFrames()]).toEqual([40, 30, 2]);
    expect(r.frameInfo(0).delay).toBe(10);
    const px = new Uint8Array(40 * 30 * 4);
    r.decodeAndBlitFrameRGBA(0, px as unknown as number[]);
    expect([...px.slice(0, 3)]).toEqual([255, 0, 0]);
    expect([...px.slice(30 * 4, 30 * 4 + 3)]).toEqual([255, 255, 255]);
  });
});
