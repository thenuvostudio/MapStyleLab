/**
 * Builds the MapLibre style from the editor's colours and pin settings, and
 * keeps the map in step when colours change (only the layers using a changed colour are
 * touched; the style is never reloaded).
 */
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

import { bindingIds, bindingValue, splitColorId, type ColorId, type ColorLookup } from './colorBindings';
import { GLYPHS_URL, SPRITE_URL, TILES_URL } from './config';
import { demoData } from './demoData';
import { BACKGROUND_COLOR, DEMO_SOURCE, mapLayers, SOURCE } from './mapLayers';
import { pinIconColorIds } from './pinIcons';
import { pinLayerSettings, type PinLookup } from './pinLayers';

const BACKGROUND_ID = 'background';

export function buildStyle(colorOf: ColorLookup, pinOf: PinLookup): StyleSpecification {
  const pins = new Map(pinLayerSettings(pinOf).map((p) => [p.layerId, p]));
  const [num, key] = splitColorId(BACKGROUND_COLOR);
  const layers: LayerSpecification[] = [
    { id: BACKGROUND_ID, type: 'background', paint: { 'background-color': colorOf(num, key) } },
  ];
  for (const { layer, colors } of mapLayers) {
    const paint: Record<string, unknown> = { ...(layer as { paint?: Record<string, unknown> }).paint };
    for (const [prop, binding] of Object.entries(colors)) paint[prop] = bindingValue(binding, colorOf);
    const pin = pins.get(layer.id);
    if (!pin) {
      layers.push({ ...layer, paint } as LayerSpecification);
      continue;
    }
    const layout = { ...(layer as { layout?: Record<string, unknown> }).layout };
    if (pin.textField !== null) layout['text-field'] = pin.textField;
    layers.push({ ...layer, paint, layout, filter: pin.filter } as LayerSpecification);
  }
  return {
    version: 8,
    sources: {
      [SOURCE]: { type: 'vector', url: TILES_URL },
      [DEMO_SOURCE]: { type: 'geojson', data: demoData },
    },
    sprite: SPRITE_URL,
    glyphs: GLYPHS_URL,
    layers,
  };
}

/** One paint property of one layer, driven by editor colours. */
interface Target {
  readonly layerId: string;
  readonly prop: string;
  readonly value: (colorOf: ColorLookup) => unknown;
}

/** Colour id → the paint properties it drives. */
export const targetsByColor: ReadonlyMap<ColorId, readonly Target[]> = (() => {
  const index = new Map<ColorId, Target[]>();
  const add = (id: ColorId, t: Target) => index.set(id, [...(index.get(id) ?? []), t]);
  const [num, key] = splitColorId(BACKGROUND_COLOR);
  add(BACKGROUND_COLOR, { layerId: BACKGROUND_ID, prop: 'background-color', value: (c) => c(num, key) });
  for (const { layer, colors } of mapLayers) {
    for (const [prop, binding] of Object.entries(colors)) {
      const t: Target = { layerId: layer.id, prop, value: (c) => bindingValue(binding, c) };
      for (const id of new Set(bindingIds(binding))) add(id, t);
    }
  }
  return index;
})();

/** Colour ids drawn somewhere on the map (paint properties or pin icons). */
export const shownColorIds: ReadonlySet<ColorId> = new Set([...targetsByColor.keys(), ...pinIconColorIds]);

/** The bit of a MapLibre map that colour updates need. */
export interface PaintableMap {
  setPaintProperty(layerId: string, prop: string, value: unknown): unknown;
}

/** Re-applies every paint property that uses one of [changed]. */
export function applyColors(map: PaintableMap, changed: Iterable<ColorId>, colorOf: ColorLookup): number {
  const done = new Set<Target>();
  for (const id of changed) {
    for (const t of targetsByColor.get(id) ?? []) {
      if (done.has(t)) continue;
      done.add(t);
      map.setPaintProperty(t.layerId, t.prop, t.value(colorOf));
    }
  }
  return done.size;
}

/** Colour ids whose standard or low zoom value differs between two colour maps. */
export function changedColorIds(
  before: { standard: Record<string, string>; lowZoom: Record<string, string> },
  after: { standard: Record<string, string>; lowZoom: Record<string, string> },
): ColorId[] {
  const ids = new Set<ColorId>();
  for (const [id, v] of Object.entries(after.standard)) if (before.standard[id] !== v) ids.add(id);
  for (const [id, v] of Object.entries(after.lowZoom)) if (before.lowZoom[id] !== v) ids.add(id);
  return [...ids];
}
