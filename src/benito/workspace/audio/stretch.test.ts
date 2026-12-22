import { describe, expect, it } from 'vitest';
import { stretch } from './stretch';

const RATE = 44100;
const tone = Float32Array.from(
  { length: RATE * 2 },
  (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / RATE)
);
const pitch = (d: Float32Array) => {
  let n = 0;
  for (let i = 1; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) n++;
  return (n / d.length) * RATE;
};

describe('velocità senza cambiare tono', () => {
  for (const speed of [0.5, 0.8, 1.25, 2])
    it(`${speed}x`, () => {
      const [d] = stretch([tone], speed);
      expect(d.length / tone.length).toBeCloseTo(1 / speed, 2);
      expect(Math.abs(pitch(d) - 440)).toBeLessThan(6);
      let peak = 0;
      for (const v of d) peak = Math.max(peak, Math.abs(v));
      expect(peak).toBeGreaterThan(0.45);
      expect(peak).toBeLessThan(0.6);
    });
});
