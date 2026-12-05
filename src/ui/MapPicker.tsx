import { useEffect, useRef, useState, type RefObject } from 'react';

import { splitColorId } from '../map/colorBindings';
import { pickTargets, type PickedFeature, type PickTarget } from '../map/pickTargets';
import { pinColorId } from '../map/pinLayers';
import { usePickStore } from '../state/pickStore';
import { useStyleStore } from '../state/styleStore';

/** Half the side of the box searched around the click, in pixels: thin lines are easy to hit. */
const HIT = 4;
/** Room kept for the list of choices near the pane's right and bottom edges. */
const LIST_W = 260;
const LIST_H = 300;
/** The hover tooltip sits this far right of and below the pointer, and keeps this much room. */
const TIP_GAP = 16;
const TIP_W = 240;
const TIP_H = 44;

/** A MapLibre mouse event, as far as the picker needs it. */
export interface PickEvent {
  readonly point: { readonly x: number; readonly y: number };
  readonly originalEvent?: { readonly shiftKey?: boolean };
}

type MapEvent = 'click' | 'mousemove' | 'mouseout' | 'movestart';

/** The bits of a MapLibre map the picker uses. */
export interface PickableMap {
  on(type: MapEvent, handler: (e: PickEvent) => void): unknown;
  off(type: MapEvent, handler: (e: PickEvent) => void): unknown;
  queryRenderedFeatures(box: [[number, number], [number, number]]): PickedFeature[];
  getZoom(): number;
  doubleClickZoom: { enable(): void; disable(): void };
}

interface Choices {
  readonly targets: readonly PickTarget[];
  readonly left: number;
  readonly top: number;
}

interface Hover {
  readonly target: PickTarget;
  /** How many more things are there (shown in the list on click). */
  readonly more: number;
  readonly left: number;
  readonly top: number;
}

const nameOf = (t: PickTarget) => (t.kind === 'pin' ? `${t.label} pin` : t.label);

function Swatch({ target }: { target: PickTarget }) {
  return <i className={target.kind === 'pin' ? 'pin' : undefined} style={{ background: colorOfTarget(target) }} aria-hidden="true" />;
}

const colorOfTarget = (t: PickTarget): string => {
  const [num, key] = splitColorId(t.kind === 'color' ? t.id : pinColorId(t.category));
  return useStyleStore.getState().previewColorOf(num, key, t.kind === 'color' && t.lowZoom);
};

/** Keys typed into a field are text, not shortcuts. */
const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * Pick from map. While the pick store says picking: a hint at the top of
 * the map, a tooltip by the pointer naming what is under it, and a click
 * on the map finds what is there. One thing found: the editor jumps to it.
 * Several (a label over a road over a park): a list at the click, top-most
 * first, to choose from. Picking stops after a pick (unless Shift is held),
 * with Esc, or with a click outside the map. `I` turns it on and off.
 */
export function MapPicker({ map, pane }: { map: PickableMap | null; pane: RefObject<HTMLElement | null> }) {
  const picking = usePickStore((s) => s.picking);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // `I` toggles picking (when the map is there); Esc stops it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      const { picking: on, setPicking } = usePickStore.getState();
      if (e.key === 'Escape' && on) {
        setPicking(false);
        e.preventDefault();
      } else if ((e.key === 'i' || e.key === 'I') && map) {
        setPicking(!on);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [map]);

  // the list goes when picking stops
  const [wasPicking, setWasPicking] = useState(picking);
  if (picking !== wasPicking) {
    setWasPicking(picking);
    if (!picking) {
      setChoices(null);
      setHover(null);
    }
  }

  useEffect(() => {
    if (!map || !picking) return;
    const targetsAt = ({ x, y }: PickEvent['point']) =>
      pickTargets(map.queryRenderedFeatures([[x - HIT, y - HIT], [x + HIT, y + HIT]]), map.getZoom());
    /** [x], [y] moved so a box [w] × [h] stays inside the pane. */
    const inPane = (x: number, y: number, w: number, h: number) => {
      const box = pane.current;
      if (!box) return { left: x, top: y };
      return { left: Math.max(Math.min(x, box.clientWidth - w), 8), top: Math.max(Math.min(y, box.clientHeight - h), 8) };
    };
    const onClick = (e: PickEvent) => {
      const targets = targetsAt(e.point);
      setHover(null);
      if (targets.length === 1) {
        usePickStore.getState().requestFocus(targets[0]);
        // Shift: keep picking, to look at several things in a row
        if (!e.originalEvent?.shiftKey) usePickStore.getState().setPicking(false);
        return;
      }
      setChoices({ targets, ...inPane(e.point.x, e.point.y, LIST_W, LIST_H) });
    };
    // the tooltip follows the pointer, worked out at most once a frame
    let frame = 0;
    let last: PickEvent['point'] | null = null;
    const showHover = () => {
      frame = 0;
      if (!last) return;
      const [target, ...rest] = targetsAt(last);
      setHover({ target, more: rest.length, ...inPane(last.x + TIP_GAP, last.y + TIP_GAP, TIP_W, TIP_H) });
    };
    const onMove = (e: PickEvent) => {
      last = e.point;
      if (frame !== 0) return;
      if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(showHover);
      else showHover();
    };
    const onOut = () => {
      last = null;
      setHover(null);
    };
    // the list belongs to where it was clicked: it goes when the map moves
    const onMoveStart = () => setChoices(null);
    // a click outside the map and the list stops picking
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && (pane.current?.contains(t) || list.current?.contains(t))) return;
      usePickStore.getState().setPicking(false);
    };
    map.doubleClickZoom.disable();
    map.on('click', onClick);
    map.on('mousemove', onMove);
    map.on('mouseout', onOut);
    map.on('movestart', onMoveStart);
    document.addEventListener('pointerdown', onDown);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      map.off('click', onClick);
      map.off('mousemove', onMove);
      map.off('mouseout', onOut);
      map.off('movestart', onMoveStart);
      map.doubleClickZoom.enable();
      document.removeEventListener('pointerdown', onDown);
    };
  }, [map, picking, pane]);

  // keyboard users land on the first choice
  useEffect(() => {
    if (choices) list.current?.querySelector('button')?.focus();
  }, [choices]);

  if (!picking) return null;
  const choose = (t: PickTarget, keepPicking: boolean) => {
    usePickStore.getState().requestFocus(t);
    if (keepPicking) setChoices(null);
    else usePickStore.getState().setPicking(false);
  };
  return (
    <>
      <div className="pick-hint" role="status">
        Click the map to find its colour · Esc to stop
      </div>
      {hover && !choices && (
        <div className="pick-tip" style={{ left: hover.left, top: hover.top }} data-testid="pick-tip" aria-hidden="true">
          <Swatch target={hover.target} />
          <span className="pick-label">{nameOf(hover.target)}</span>
          <span className="pick-cat">
            {hover.target.categoryTitle}
            {hover.more > 0 && ` · +${hover.more} more`}
          </span>
        </div>
      )}
      {choices && (
        <div
          ref={list}
          className="pick-choices"
          role="menu"
          aria-label="What's here"
          style={{ left: choices.left, top: choices.top }}
          data-testid="pick-choices"
        >
          <div className="pick-choices-title">What's here</div>
          {choices.targets.map((t) => (
            <button
              key={t.kind === 'color' ? t.id : `pin:${t.typeId}`}
              type="button"
              role="menuitem"
              aria-label={`${nameOf(t)}, ${t.categoryTitle}`}
              onClick={(e) => choose(t, e.shiftKey)}
            >
              <Swatch target={t} />
              <span className="pick-label">{nameOf(t)}</span>
              <span className="pick-cat">{t.categoryTitle}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
