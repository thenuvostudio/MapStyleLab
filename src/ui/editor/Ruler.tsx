import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** One stop on the ruler. */
export interface RulerStop {
  readonly label: string;
  /** Shown under the label while the ruler is hovered. */
  readonly count: string;
  /** Tint of the card; the ruler's backdrop takes the current card's tint. */
  readonly tint: string;
}

export const STOP_WIDTH = 150;
const WHEEL_STEP = 60;
const DRAG_STEP = STOP_WIDTH * 0.6;

/**
 * Ruler along the bottom of the edit side, after the reveal app's ruler: a
 * tape of labelled ticks slides past a fixed, glowing needle. It follows the
 * cards and drives them: scroll (60 px a step), drag, click a tick, or use
 * the arrow keys. The stops do not loop.
 */
export function Ruler({
  stops,
  index,
  onGo,
  label = 'Cards',
}: {
  stops: readonly RulerStop[];
  index: number;
  onGo: (i: number) => void;
  label?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const drag = useRef<{ id: number; x: number; moved: boolean } | null>(null);
  const n = stops.length;
  const go = (i: number) => {
    const t = Math.min(Math.max(i, 0), n - 1);
    if (t !== index) onGo(t);
  };

  // wheel: a native listener, so the page doesn't scroll as well
  const latest = useRef({ index, go });
  useLayoutEffect(() => {
    latest.current = { index, go };
  });
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let acc = 0;
    let at = latest.current.index;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (latest.current.index !== at) {
        at = latest.current.index;
        acc = 0;
      }
      acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      while (Math.abs(acc) >= WHEEL_STEP) {
        const d = Math.sign(acc);
        at = Math.min(Math.max(at + d, 0), n - 1);
        acc -= WHEEL_STEP * d;
      }
      latest.current.go(at);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [n]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) < DRAG_STEP) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    const steps = Math.trunc(dx / DRAG_STEP);
    d.x += steps * DRAG_STEP;
    go(index - steps); // dragging the tape right brings earlier stops under the needle
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // a drag shouldn't also click the tick it ends on
    if (drag.current?.moved) e.preventDefault();
    window.setTimeout(() => (drag.current = null), 0);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') go(index - 1);
    else if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(n - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={root}
      className={`ruler${open ? ' open' : ''}`}
      data-testid="ruler"
      role="tablist"
      aria-label={label}
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <div className="ruler-bg" />
      <div className="ruler-tint" style={{ ['--tint' as string]: stops[index]?.tint }} />
      <div className="track">
        <div className="tape" style={{ transform: `translateX(${-(index + 0.5) * STOP_WIDTH}px)` }}>
          {stops.map((s, i) => (
            <button
              key={`${i}-${s.label}`}
              type="button"
              role="tab"
              tabIndex={-1}
              aria-selected={i === index}
              className={`tick${i === index ? ' current' : ''}`}
              data-testid={`ruler-tick-${i}`}
              style={{ width: STOP_WIDTH }}
              onClick={() => {
                if (!drag.current?.moved) go(i);
              }}
            >
              <span className="label">{s.label}</span>
              <span className="count">{s.count}</span>
            </button>
          ))}
        </div>
        <div className="needle" aria-hidden="true" />
      </div>
    </div>
  );
}
