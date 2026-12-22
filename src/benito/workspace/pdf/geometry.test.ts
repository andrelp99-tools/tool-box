import { describe, expect, it } from 'vitest';
import {
  cropBox,
  numberPrims,
  svgTurn,
  toUser,
  turnPoint,
  turnRect,
  viewSize
} from './geometry';

const box = { x: 10, y: 20, width: 200, height: 300 };

describe('geometria delle pagine', () => {
  it('riporta gli angoli a vista sugli angoli interni, per ogni rotazione', () => {
    // angolo in basso a sinistra di come si vede la pagina
    expect(toUser(0, 0, box, 0)).toEqual({ x: 10, y: 20 });
    expect(toUser(0, 0, box, 90)).toEqual({ x: 210, y: 20 });
    expect(toUser(0, 0, box, 180)).toEqual({ x: 210, y: 320 });
    expect(toUser(0, 0, box, 270)).toEqual({ x: 10, y: 320 });
    expect(toUser(0, 0, box, -90)).toEqual(toUser(0, 0, box, 270));
  });

  it('girare avanti e indietro riporta al punto di partenza', () => {
    for (const d of [0, 90, 180, 270]) {
      const p = turnPoint(0.2, 0.7, d);
      const q = turnPoint(p.x, p.y, -d);
      expect(q.x).toBeCloseTo(0.2);
      expect(q.y).toBeCloseTo(0.7);
    }
  });

  it('gira un rettangolo tenendo lati positivi', () => {
    const r = turnRect({ x: 0.1, y: 0.2, w: 0.3, h: 0.1 }, 90);
    expect(r.x).toBeCloseTo(0.7);
    expect(r.y).toBeCloseTo(0.1);
    expect(r.w).toBeCloseTo(0.1);
    expect(r.h).toBeCloseTo(0.3);
  });

  it('taglia i margini come si vedono anche se la pagina è girata', () => {
    const m = { top: 10, bottom: 0, left: 0, right: 0 };
    expect(cropBox(box, 0, m)).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 270
    });
    // girata di 90°: il lato in alto a vista è il lato sinistro interno
    expect(cropBox(box, 90, m)).toEqual({
      x: 30,
      y: 20,
      width: 180,
      height: 300
    });
    expect(viewSize(200, 300, 90)).toEqual([300, 200]);
    expect(svgTurn(200, 300, 0)).toBe('');
  });

  it('numera saltando la copertina', () => {
    const o = {
      numbers: true,
      format: '{n}/{N}',
      vpos: 'bottom' as const,
      align: 'center' as const,
      header: '',
      footer: '',
      size: 10,
      start: 1,
      skipFirst: true,
      color: '#000000'
    };
    const at = (i: number) =>
      numberPrims(o, 200, 300, i, 5, '', () => 20).map(
        (p) => p.k === 'text' && p.text
      );
    expect(at(0)).toEqual([]);
    expect(at(1)).toEqual(['1/4']);
    expect(at(4)).toEqual(['4/4']);
  });
});
