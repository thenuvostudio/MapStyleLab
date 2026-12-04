/**
 * How a map layer's paint colour is tied to the editor's colours.
 *
 * A binding is either one colour id (`c8.motorway`), or a `match` on a
 * feature property that picks a colour id per value (used for POI labels,
 * whose colour depends on the POI's class).
 */
import type { ExpressionSpecification } from 'maplibre-gl';

import { categories, hasVariants } from '../data/categories';

export type ColorId = string;

export interface MatchBinding {
  /** Feature property to look at, e.g. `class`. */
  readonly property: string;
  readonly cases: readonly (readonly [values: readonly string[], color: ColorId])[];
  readonly fallback: ColorId;
}

export type ColorBinding = ColorId | MatchBinding;

/** Road fills (category 8) switch to their Low zoom colours below this zoom. */
export const LOW_ZOOM_BELOW = 13;

const variantCategories = new Set(categories.filter(hasVariants).map((c) => c.num));

/** `c8.motorway` → [8, 'motorway']. */
export function splitColorId(id: ColorId): [num: number, key: string] {
  const m = /^c(\d+)\.(.+)$/.exec(id);
  if (!m) throw new RangeError(`Not a colour id: ${id}`);
  return [Number(m[1]), m[2]];
}

export type ColorLookup = (num: number, key: string, lowZoom?: boolean) => string;

/** The paint value for one colour id: a plain colour, or a zoom step for road fills. */
function colorValue(id: ColorId, colorOf: ColorLookup): string | ExpressionSpecification {
  const [num, key] = splitColorId(id);
  const standard = colorOf(num, key);
  if (!variantCategories.has(num)) return standard;
  return ['step', ['zoom'], colorOf(num, key, true), LOW_ZOOM_BELOW, standard];
}

/** Turns a binding into a MapLibre paint value using the current colours. */
export function bindingValue(binding: ColorBinding, colorOf: ColorLookup): string | ExpressionSpecification {
  if (typeof binding === 'string') return colorValue(binding, colorOf);
  const args: unknown[] = [];
  for (const [values, id] of binding.cases) args.push([...values], colorValue(id, colorOf));
  return ['match', ['get', binding.property], ...args, colorValue(binding.fallback, colorOf)] as unknown as ExpressionSpecification;
}

/** Every colour id a binding uses. */
export function bindingIds(binding: ColorBinding): ColorId[] {
  if (typeof binding === 'string') return [binding];
  return [...binding.cases.map(([, id]) => id), binding.fallback];
}
