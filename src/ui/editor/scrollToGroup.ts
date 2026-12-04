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
 */
export function useRulerFocus<K extends string | number>(
  focus: K | undefined,
  root: RefObject<HTMLElement | null>,
  onArrive: (focus: K) => void,
): void {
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
        });
      },
    );
    return () => cancel();
  }, [focus, root]);
}
