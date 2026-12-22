import { describe, expect, it } from 'vitest';
import {
  cropPixels,
  dragCorner,
  fitRatio,
  flipCrop,
  FULL,
  moveCrop,
  turnCrop
} from './crop';

const r = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 };

describe('ritaglio', () => {
  it('quattro giri riportano al punto di partenza', () => {
    let q = r;
    for (let i = 0; i < 4; i++) q = turnCrop(q);
    (['x', 'y', 'w', 'h'] as const).forEach((k) =>
      expect(q[k]).toBeCloseTo(r[k])
    );
    expect(turnCrop({ x: 0, y: 0, w: 0.2, h: 0.1 }).x).toBeCloseTo(0.9);
    expect(flipCrop(flipCrop(r)).x).toBeCloseTo(r.x);
  });
  it('rispetta le proporzioni in pixel e resta dentro', () => {
    const f = fitRatio(FULL, 1, 1600, 900);
    expect(f.w * 1600).toBeCloseTo(f.h * 900);
    for (const c of ['tl', 'tr', 'bl', 'br'] as const) {
      const d = dragCorner(r, c, c[1] === 'l' ? -2 : 3, 0.5, 16 / 9, 1600, 900);
      expect((d.w * 1600) / (d.h * 900)).toBeCloseTo(16 / 9);
      expect(Math.min(d.x, d.y)).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.max(d.x + d.w, d.y + d.h)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
  it('non esce dai bordi', () => {
    expect(moveCrop(r, 5, -5)).toMatchObject({ x: 0.7, y: 0 });
    const p = cropPixels({ x: 0.999, y: 0.999, w: 0.5, h: 0.5 }, 100, 50);
    expect(p.x + p.w).toBeLessThanOrEqual(100);
    expect(p.y + p.h).toBeLessThanOrEqual(50);
    expect(p.w).toBeGreaterThan(0);
  });
});
