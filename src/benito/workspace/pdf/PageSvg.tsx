// BenitoTools: una pagina con sopra tutte le modifiche, disegnata come sarà nel PDF.
import React, { SVGProps, useEffect, useRef, useState } from 'react';
import { thumbnail } from '../../pdf/lib';
import { DocSrc, Edits, PageRef } from './engine';
import {
  Measure,
  normRot,
  numberPrims,
  Prim,
  svgTurn,
  viewSize,
  watermarkPrims
} from './geometry';

const cache = new WeakMap<DocSrc, Map<string, Promise<string>>>();

function thumb(doc: DocSrc, src: number, width: number) {
  let m = cache.get(doc);
  if (!m) cache.set(doc, (m = new Map()));
  const key = `${src}-${width}`;
  let p = m.get(key);
  if (!p) {
    p = thumbnail(doc.pdf, src + 1, width);
    p.catch(() => m!.delete(key));
    m.set(key, p);
  }
  return p;
}

/** Miniatura disegnata solo quando la pagina sta per comparire sullo schermo. */
function useThumb(doc: DocSrc | undefined, src: number | null, width: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!doc || src === null) return setUrl(undefined);
    let alive = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        thumb(doc, src, width).then(
          (u) => alive && setUrl(u),
          () => undefined
        );
      },
      { rootMargin: '400px' }
    );
    io.observe(ref.current!);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [doc, src, width]);
  return { ref, url };
}

function PrimSvg({ p, H }: { p: Prim; H: number }) {
  const place = `translate(${p.x} ${H - p.y}) rotate(${-p.angle})`;
  return p.k === 'text' ? (
    <text
      transform={place}
      fontSize={p.size}
      fontWeight={p.bold ? 700 : 400}
      fill={p.color}
      opacity={p.opacity}
      textLength={p.width || undefined}
      lengthAdjust="spacingAndGlyphs"
      xmlSpace="preserve"
    >
      {p.text}
    </text>
  ) : (
    <rect
      transform={place}
      y={-p.height}
      width={p.width}
      height={p.height}
      fill="none"
      stroke={p.color}
      strokeWidth={p.stroke}
      opacity={p.opacity}
    />
  );
}

export interface PageCtx {
  docs: DocSrc[];
  count: number;
  edits: Edits;
  measure: Measure | null;
  today: string;
  /** pagine (indici) a cui valgono margini e filigrana */
  cropIdx: Set<number>;
  wmIdx: Set<number>;
}

/** Dimensioni della pagina senza la rotazione dell'utente. */
export function baseSize(docs: DocSrc[], p: PageRef) {
  const s = p.src === null ? docs[0]?.sizes[0] : docs[p.doc].sizes[p.src];
  return { w: s?.w ?? 595, h: s?.h ?? 842 };
}

interface Props extends SVGProps<SVGSVGElement> {
  ctx: PageCtx;
  page: PageRef;
  index: number;
  /** pagina intera, senza taglio dei margini e scritte (per firmare e oscurare) */
  big?: boolean;
  /** disegni aggiuntivi nelle coordinate della vista */
  over?: (W: number, H: number) => React.ReactNode;
}

export function PageSvg({ ctx, page, index, big, over, ...rest }: Props) {
  const { edits: e, measure } = ctx;
  const { ref, url } = useThumb(ctx.docs[page.doc], page.src, big ? 1100 : 260);
  const { w, h } = baseSize(ctx.docs, page);
  const [W0, H0] = viewSize(w, h, page.rot);
  const m = !big && e.margini && ctx.cropIdx.has(index) ? e.margini : null;
  const x = m ? (W0 * m.left) / 100 : 0;
  const y = m ? (H0 * m.top) / 100 : 0;
  const W = m ? W0 * (1 - (m.left + m.right) / 100) : W0;
  const H = m ? H0 * (1 - (m.top + m.bottom) / 100) : H0;
  const prims =
    big || !measure
      ? []
      : [
          ...(e.filigrana && ctx.wmIdx.has(index)
            ? watermarkPrims(e.filigrana, W, H, measure)
            : []),
          ...(e.numeri
            ? numberPrims(e.numeri, W, H, index, ctx.count, ctx.today, measure)
            : [])
        ];

  return (
    <svg
      ref={ref}
      className="pdfpage"
      viewBox={`0 0 ${W} ${H}`}
      width={W * 2}
      height={H * 2}
      style={e.bn ? { filter: 'grayscale(1)' } : undefined}
      {...rest}
    >
      <g transform={`translate(${-x} ${-y})`}>
        <g transform={svgTurn(w, h, page.rot)}>
          {url && (
            <image href={url} width={w} height={h} preserveAspectRatio="none" />
          )}
          {e.oscura?.rects
            .filter((r) => r.page === page.id)
            .map((r, i) => (
              <rect
                key={i}
                x={r.x * w}
                y={r.y * h}
                width={r.w * w}
                height={r.h * h}
                fill="#000"
              />
            ))}
        </g>
        {e.firma?.places
          .filter((s) => s.page === page.id)
          .map((s) => {
            const [fw, fh] = viewSize(w, h, s.rot);
            const sw = s.w * fw;
            const sh = sw / e.firma!.ratio;
            return (
              <g
                key={s.id}
                transform={svgTurn(fw, fh, normRot(page.rot - s.rot))}
              >
                <image
                  data-sign={s.id}
                  href={e.firma!.img}
                  x={s.x * fw}
                  y={s.y * fh}
                  width={sw}
                  height={sh}
                  preserveAspectRatio="none"
                  style={big ? { cursor: 'move' } : undefined}
                />
                {e.firma!.date && (
                  <text
                    x={s.x * fw}
                    y={s.y * fh + sh + 12}
                    fontSize={9}
                    fill="#333"
                  >
                    {ctx.today}
                  </text>
                )}
              </g>
            );
          })}
      </g>
      {prims.map((p, i) => (
        <PrimSvg key={i} p={p} H={H} />
      ))}
      {over?.(W, H)}
    </svg>
  );
}
