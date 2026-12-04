import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

/** Angle between neighbouring cards on the cylinder. */
export const STEP_DEG = 36;
/** How far the stage pulls back mid-turn, so the neighbouring card peeks in. */
export const PULL_BACK = 0.16;
const TURN_MS = 600;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
/** A drag longer than this share of the width turns to the next card. */
const DRAG_TURN = 0.18;

const INTERACTIVE = 'button, input, select, textarea, a, label, dialog, [role="switch"], [data-no-drag]';

/**
 * Cards on a turning cylinder (the rotating panel surface). At rest only the
 * front card shows, edge to edge; while turning the stage pulls back and the
 * neighbouring card peeks in at the side. Drag sideways on a card to turn.
 */
export function Cylinder({
  index,
  onIndexChange,
  faces,
}: {
  index: number;
  onIndexChange: (i: number) => void;
  faces: readonly ReactNode[];
}) {
  const stage = useRef<HTMLDivElement>(null);
  const pull = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** The card the drum last came to rest on. */
  const [restIndex, setRestIndex] = useState(index);
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // pull back mid-turn when the card changes (not for drags, which pull back as they go)
  const lastIndex = useRef(index);
  useEffect(() => {
    if (lastIndex.current === index) return;
    lastIndex.current = index;
    const el = pull.current;
    if (!el || typeof el.animate !== 'function' || gesture.current) return;
    el.animate(
      [{ transform: 'scale(1)' }, { transform: `scale(${1 - PULL_BACK})` }, { transform: 'scale(1)' }],
      { duration: TURN_MS, easing: 'ease-in-out' },
    );
  }, [index]);

  const n = faces.length;
  const dragSteps = drag !== null && width > 0 ? -drag / width : 0;
  const pos = Math.min(Math.max(index + dragSteps, -0.3), n - 0.7);
  const moving = drag !== null || restIndex !== index;
  const radius = width > 0 ? width / 2 / Math.tan(((STEP_DEG / 2) * Math.PI) / 180) + 0.05 * width : 0;
  const dragPull = drag !== null ? 1 - PULL_BACK * Math.sin(Math.PI * Math.abs(pos - Math.floor(pos))) : 1;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as Element).closest(INTERACTIVE)) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.dragging) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null; // a vertical scroll, not a turn
        return;
      }
      if (Math.abs(dx) < 8) return;
      g.dragging = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDrag(dx);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g?.dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const dx = e.clientX - g.x;
    setDrag(null);
    if (width > 0 && Math.abs(dx) > width * DRAG_TURN) {
      const target = Math.min(Math.max(index + (dx < 0 ? 1 : -1), 0), n - 1);
      if (target !== index) onIndexChange(target);
    }
  };

  return (
    <div
      ref={stage}
      className={`stage${moving ? ' turning' : ''}`}
      data-testid="edit-cylinder"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div ref={pull} className="pull" style={{ transform: `scale(${dragPull})` }}>
        <div
          className="drum"
          style={{
            transform: `translateZ(${-radius}px) rotateY(${-pos * STEP_DEG}deg)`,
            transition: drag !== null ? 'none' : `transform ${TURN_MS}ms ${EASE}`,
          }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === 'transform') setRestIndex(index);
          }}
        >
          {faces.map((face, i) => (
            <div
              key={i}
              className="face"
              data-testid={`face-${i}`}
              aria-hidden={i !== index}
              inert={i !== index}
              style={{
                transform: `rotateY(${i * STEP_DEG}deg) translateZ(${radius}px)`,
                visibility: moving || i === index ? 'visible' : 'hidden',
              }}
            >
              {face}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
