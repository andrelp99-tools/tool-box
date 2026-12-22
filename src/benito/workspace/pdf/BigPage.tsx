// BenitoTools: pagina grande su cui mettere la firma o disegnare i riquadri da oscurare.
import React, { PointerEvent, useRef, useState } from 'react';
import { Ic } from '../icons';
import { useWt } from '../strings';
import { usePt } from '../../pdf/strings';
import { FracRect, normRot, turnPoint, turnRect } from './geometry';
import { baseSize, PageCtx, PageSvg } from './PageSvg';
import { newId, Opts, State } from './state';

export function BigPage({
  s,
  ctx,
  setOpts,
  setBig
}: {
  s: State;
  ctx: PageCtx;
  setOpts: <K extends keyof Opts>(id: K, v: Partial<Opts[K]>) => void;
  setBig: (i: number) => void;
}) {
  const wt = useWt().pdf;
  const pt = usePt();
  const page = s.pages[s.big];
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<FracRect | null>(null);
  const redact = s.sel === 'oscura';
  const { firma, oscura } = s.opts;

  const at = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const lim = (v: number) => Math.min(1, Math.max(0, v));
    return {
      x: lim((e.clientX - r.left) / r.width),
      y: lim((e.clientY - r.top) / r.height)
    };
  };
  const boxTo = (p: { x: number; y: number }): FracRect => {
    const a = from.current!;
    return {
      x: Math.min(a.x, p.x),
      y: Math.min(a.y, p.y),
      w: Math.abs(a.x - p.x),
      h: Math.abs(a.y - p.y)
    };
  };
  /** altezza della firma come frazione della pagina, nella vista `rot` */
  const signH = (w: number, rot: number) => {
    const b = baseSize(s.docs, page);
    const [W, H] = normRot(rot) % 180 ? [b.h, b.w] : [b.w, b.h];
    return (w * W) / firma.ratio / H;
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    const p = at(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (redact) {
      from.current = p;
      return;
    }
    if (!firma.img) return;
    const id = Number((e.target as Element).getAttribute('data-sign'));
    const hit = firma.places.find((q) => q.id === id);
    if (hit) {
      const f = turnPoint(p.x, p.y, hit.rot - page.rot);
      drag.current = { id, dx: f.x - hit.x, dy: f.y - hit.y };
      return;
    }
    const w = 0.3;
    const h = signH(w, page.rot);
    const n = {
      id: newId(),
      page: page.id,
      rot: page.rot,
      w,
      x: Math.min(1 - w, Math.max(0, p.x - w / 2)),
      y: Math.min(1 - h, Math.max(0, p.y - h / 2))
    };
    drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y };
    setOpts('firma', { places: [...firma.places, n] });
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = at(e);
    if (from.current) setDraft(boxTo(p));
    const d = drag.current;
    if (!d) return;
    setOpts('firma', {
      places: firma.places.map((q) => {
        if (q.id !== d.id) return q;
        const f = turnPoint(p.x, p.y, q.rot - page.rot);
        return {
          ...q,
          x: Math.min(1 - q.w, Math.max(0, f.x - d.dx)),
          y: Math.min(1 - signH(q.w, q.rot), Math.max(0, f.y - d.dy))
        };
      })
    });
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    drag.current = null;
    if (!from.current) return;
    const p = at(e);
    const r = boxTo(p);
    from.current = null;
    setDraft(null);
    if (r.w < 0.01 && r.h < 0.01) {
      const q = turnPoint(p.x, p.y, -page.rot);
      const i = oscura.rects.findIndex(
        (k) =>
          k.page === page.id &&
          q.x >= k.x &&
          q.x <= k.x + k.w &&
          q.y >= k.y &&
          q.y <= k.y + k.h
      );
      if (i >= 0)
        setOpts('oscura', { rects: oscura.rects.filter((_, k) => k !== i) });
    } else
      setOpts('oscura', {
        rects: [...oscura.rects, { page: page.id, ...turnRect(r, -page.rot) }]
      });
  };
  const cancel = () => {
    drag.current = from.current = null;
    setDraft(null);
  };

  return (
    <div className="bigpage">
      <PageSvg
        ctx={ctx}
        page={page}
        index={s.big}
        big
        role="img"
        aria-label={`${pt.page} ${s.big + 1}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        over={(W, H) =>
          draft && (
            <rect
              x={draft.x * W}
              y={draft.y * H}
              width={draft.w * W}
              height={draft.h * H}
              fill="#000a"
              stroke="#f00"
            />
          )
        }
      />
      {s.pages.length > 1 && (
        <div className="pager">
          <button
            type="button"
            disabled={s.big === 0}
            onClick={() => setBig(s.big - 1)}
            aria-label={wt.prevPage}
          >
            <Ic n="chevron-left" />
          </button>
          {pt.page} {s.big + 1} {pt.of} {s.pages.length}
          <button
            type="button"
            disabled={s.big === s.pages.length - 1}
            onClick={() => setBig(s.big + 1)}
            aria-label={wt.nextPage}
          >
            <Ic n="chevron-right" />
          </button>
        </div>
      )}
    </div>
  );
}
