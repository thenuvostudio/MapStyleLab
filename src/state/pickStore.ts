/**
 * Pick from map: whether the tool is on, and the last thing picked, which
 * the editor jumps to. Kept apart from the style store: none of it is saved.
 */
import { create } from 'zustand';

import { categories, hasVariants } from '../data/categories';
import type { PickTarget } from '../map/pickTargets';
import { useStyleStore } from './styleStore';

export interface FocusRequest {
  readonly target: PickTarget;
  /** Tells two picks of the same thing apart: each one jumps. */
  readonly at: number;
}

export interface PickState {
  /** True while the map waits for a pick. */
  readonly picking: boolean;
  /** The editor's jump to the last pick; null until something is picked. */
  readonly focus: FocusRequest | null;
  setPicking(on: boolean): void;
  /**
   * Jumps the editor to [target]. A colour's category also switches to the
   * variant the map showed where it was picked (Low zoom below zoom 13).
   */
  requestFocus(target: PickTarget): void;
}

let count = 0;

export const usePickStore = create<PickState>()((set) => ({
  picking: false,
  focus: null,
  setPicking: (on) => set({ picking: on }),
  requestFocus(target) {
    if (target.kind === 'color' && hasVariants(categories.find((c) => c.num === target.num)!)) {
      useStyleStore.getState().setVariant(target.num, target.lowZoom ? 1 : 0);
    }
    set({ focus: { target, at: ++count } });
  },
}));

/** The pick store as it starts (for tests). */
export const initialPick = () => ({ picking: false, focus: null });
