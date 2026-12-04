import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

export const SPLIT_DEFAULT = 0.4;
export const SPLIT_MIN = 0.25;
export const SPLIT_MAX = 0.75;

const clampSplit = (v: number) => Math.min(Math.max(v, SPLIT_MIN), SPLIT_MAX);

/**
 * Left and right panes with a draggable 8px bar between them. The left
 * pane starts at 40% and stays between 25% and 75% of the width.
 */
export function SplitView({ left, right }: { left: ReactNode; right: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(SPLIT_DEFAULT);
  const [dragging, setDragging] = useState(false);
  // read in pointer handlers, which can run before React re-renders
  const draggingRef = useRef(false);

  const moveTo = (clientX: number) => {
    const box = root.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    setSplit(clampSplit((clientX - box.left) / box.width));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) moveTo(e.clientX);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    draggingRef.current = false;
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    if (e.key === 'ArrowLeft') setSplit((s) => clampSplit(s - step));
    else if (e.key === 'ArrowRight') setSplit((s) => clampSplit(s + step));
    else if (e.key === 'Home') setSplit(SPLIT_MIN);
    else if (e.key === 'End') setSplit(SPLIT_MAX);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={`split-view${dragging ? ' dragging' : ''}`}>
      <div className="split-left" style={{ flexBasis: `${split * 100}%` }}>
        {left}
      </div>
      <div
        className="split-bar"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize map and editor"
        aria-valuemin={SPLIT_MIN * 100}
        aria-valuemax={SPLIT_MAX * 100}
        aria-valuenow={Math.round(split * 100)}
        tabIndex={0}
        title="Drag to resize"
        data-testid="split-bar"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      />
      <div className="split-right">{right}</div>
    </div>
  );
}
