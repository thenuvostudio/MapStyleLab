import { useEffect, useRef, type RefObject } from 'react';
import { flushSync } from 'react-dom';

/** How long the card takes to glide to a group. */
const GLIDE_MS = 520;
/** Groups open and close in 0.32s (see .gbody in editor.css); the view is held a bit longer. */
const HOLD_MS = 420;
/** Gap above a group glided to the top: clear of the top-right icons (see .card-scroll). */
const TOP_GAP = 64;

const ease = (p: number) => 1 - Math.pow(1 - p, 3);

function groupIn(root: HTMLElement | null, groupKey: string) {
  const el = [...(root?.querySelectorAll<HTMLElement>('[data-group]') ?? [])].find((g) => g.dataset.group === groupKey);
  const scroller = el?.closest<HTMLElement>('.card-scroll');
  return el && scroller ? { el, scroller } : null;
}

const topOf = (el: HTMLElement, scroller: HTMLElement) => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;

/** A row flashes this long once the card has glided to it (see [data-flash] in editor.css). */
export const FLASH_MS = 1600;

/** One row to show after the group opens: the `data-row` value, and a stamp so the same row can be asked for again. */
export interface RowFocus {
  readonly row: string;
  readonly at: number;
}

/** Glides [scroller] until [row] is in view (centred when it was out of view), then flashes it. */
function showRow(row: HTMLElement, scroller: HTMLElement): () => void {
  const top = topOf(row, scroller);
  const inView = top >= TOP_GAP && top + row.offsetHeight <= scroller.clientHeight;
  const flash = () => {
    row.setAttribute('data-flash', '');
    const timer = setTimeout(() => row.removeAttribute('data-flash'), FLASH_MS);
    return () => {
      clearTimeout(timer);
      row.removeAttribute('data-flash');
    };
  };
  if (inView) return flash();
  const from = scroller.scrollTop;
  const end = Math.min(
    Math.max(from + top - (scroller.clientHeight - row.offsetHeight) / 2, 0),
    scroller.scrollHeight - scroller.clientHeight,
  );
  let stop = () => {};
  const cancel = animate(
    GLIDE_MS,
    (p) => {
      scroller.scrollTop = from + (end - from) * ease(p);
    },
    () => {
      stop = flash();
    },
  );
  return () => {
    cancel();
    stop();
  };
}

/** Runs [step] every frame for [ms] (with the share done, 0–1), then [done]. Returns a cancel function. */
function animate(ms: number, step: (p: number) => void, done: () => void): () => void {
  if (typeof requestAnimationFrame !== 'function') {
    step(1);
    done();
    return () => {};
  }
  let start: number | null = null;
  let frame = requestAnimationFrame(function tick(now) {
    start ??= now;
    const p = Math.min((now - start) / ms, 1);
    step(p);
    if (p < 1) frame = requestAnimationFrame(tick);
    else done();
  });
  return () => cancelAnimationFrame(frame);
}

/**
 * Follows the ruler on an advanced card, in two steps so nothing jumps:
 * 1. glide the card from where it is to the group [focus], nothing opening
 *    or closing yet, so the list simply scrolls from the last category to
 *    the next;
 * 2. call [onArrive] (open the group, close the last one) and hold the
 *    group where it is. Groups above it are off screen, so they close at
 *    once and the view is corrected in the same frame; groups below it
 *    slide shut as usual.
 * 3. with [row] (a pick from the map), glide on to that row of the group
 *    and flash it. A new [row] runs all three steps again, even for the
 *    group already in focus.
 */
export function useRulerFocus<K extends string | number>(
  focus: K | undefined,
  root: RefObject<HTMLElement | null>,
  onArrive: (focus: K) => void,
  row?: RowFocus,
): void {
  const rowKey = row?.row;
  const rowAt = row?.at;
  const arrive = useRef(onArrive);
  useEffect(() => {
    arrive.current = onArrive;
  });
  useEffect(() => {
    if (focus === undefined) return;
    const found = groupIn(root.current, String(focus));
    if (!found) {
      arrive.current(focus);
      return;
    }
    const rowIn = (scroller: HTMLElement) =>
      rowKey === undefined
        ? null
        : ([...scroller.querySelectorAll<HTMLElement>('[data-row]')].find((r) => r.dataset.row === rowKey) ?? null);
    const { el, scroller } = found;
    let cancel = () => {};
    const from = scroller.scrollTop;
    const target = () => Math.min(Math.max(scroller.scrollTop + topOf(el, scroller) - TOP_GAP, 0), scroller.scrollHeight - scroller.clientHeight);
    const end = target();
    cancel = animate(
      GLIDE_MS,
      (p) => {
        scroller.scrollTop = from + (end - from) * ease(p);
      },
      () => {
        const at = topOf(el, scroller);
        const above = [...scroller.querySelectorAll<HTMLElement>('[data-group] > .gbody')].filter(
          (body) => body.getBoundingClientRect().top < el.getBoundingClientRect().top,
        );
        for (const body of above) body.style.transition = 'none';
        flushSync(() => arrive.current(focus));
        const hold = () => {
          scroller.scrollTop += topOf(el, scroller) - at;
        };
        hold();
        // keep it still while anything else settles
        cancel = animate(HOLD_MS, hold, () => {
          for (const body of above) body.style.transition = '';
          const target = rowIn(scroller);
          if (target) cancel = showRow(target, scroller);
        });
      },
    );
    return () => cancel();
  }, [focus, root, rowKey, rowAt]);
}
