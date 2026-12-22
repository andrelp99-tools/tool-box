// BenitoTools: riquadro di ritaglio da trascinare sopra una foto o un video.
import React, { KeyboardEvent, PointerEvent, useRef } from 'react';
import { Corner, dragCorner, moveCrop, Rect } from './crop';

const CORNERS: Corner[] = ['tl', 'tr', 'bl', 'br'];

export function CropBox({
  rect,
  ratio,
  W,
  H,
  label,
  round,
  onChange
}: {
  rect: Rect;
  ratio: number;
  /** misure dell'immagine intera, come si vede */
  W: number;
  H: number;
  label: string;
  round?: boolean;
  /** senza, mostra solo la parte tagliata via */
  onChange?: (r: Rect) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; r: Rect } | null>(null);
  const at = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return {
      x: (e.clientX - b.left) / b.width,
      y: (e.clientY - b.top) / b.height
    };
  };
  const down = (e: PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { ...at(e), r: rect };
  };
  const up = () => (start.current = null);
  const move = (e: PointerEvent, c?: Corner) => {
    const s = start.current;
    if (!s) return;
    e.stopPropagation();
    const p = at(e);
    onChange!(
      c
        ? dragCorner(s.r, c, p.x, p.y, ratio, W, H)
        : moveCrop(s.r, p.x - s.x, p.y - s.y)
    );
  };
  const key = (e: KeyboardEvent, c?: Corner) => {
    const d = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    }[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const [dx, dy] = d.map((v) => v * 0.01);
    if (!c) return onChange!(moveCrop(rect, dx, dy));
    const x = c[1] === 'l' ? rect.x : rect.x + rect.w;
    const y = c[0] === 't' ? rect.y : rect.y + rect.h;
    onChange!(dragCorner(rect, c, x + dx, y + dy, ratio, W, H));
  };
  const css = {
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.w * 100}%`,
    height: `${rect.h * 100}%`,
    borderRadius: round ? '50%' : 0
  };
  return (
    <div className="cropbox" ref={box}>
      <div className="shade" style={css} />
      {onChange && (
        <div
          className="hold"
          style={{ ...css, borderRadius: 0 }}
          role="group"
          tabIndex={0}
          aria-label={label}
          onPointerDown={down}
          onPointerMove={(e) => move(e)}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => key(e)}
        >
          {CORNERS.map((c) => (
            <span
              key={c}
              className={c}
              tabIndex={0}
              role="button"
              aria-label={`${label} ${c}`}
              onPointerDown={down}
              onPointerMove={(e) => move(e, c)}
              onPointerUp={up}
              onPointerCancel={up}
              onKeyDown={(e) => key(e, c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
