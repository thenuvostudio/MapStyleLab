/**
 * Pick from map: what the user pointed at, as the editor settings that draw
 * it. Turns the features MapLibre found under the pointer
 * (`queryRenderedFeatures`, top-most first) into colours and pin types,
 * using the colour bindings every map layer already has (see mapLayers.ts).
 */
import { categories, hasVariants } from '../data/categories';
import { pinCategories, pinTypes } from '../data/pins';
import { splitColorId, LOW_ZOOM_BELOW, type ColorBinding, type ColorId } from './colorBindings';
import { BACKGROUND_COLOR, mapLayers, type StyledLayer } from './mapLayers';
import { MARKER_LAYER, MARKER_NAME_LAYER, MARKER_TYPE, pinColorId, pinLayerId, pinSubclass, poiPinCategories } from './pinLayers';

/** One editor colour to jump to. */
export interface ColorTarget {
  readonly kind: 'color';
  /** `c8.motorway`. */
  readonly id: ColorId;
  readonly num: number;
  readonly key: string;
  /** The colour's label, e.g. `Motorway`. */
  readonly label: string;
  /** Its category, e.g. `Roads (fill)`. */
  readonly categoryTitle: string;
  /** Picked below the Low zoom switch-over, on a category with a Low zoom variant: the map shows the Low zoom colour. */
  readonly lowZoom: boolean;
}

/** One pin type to jump to. */
export interface PinTarget {
  readonly kind: 'pin';
  /** The pin type, e.g. `amenity=cafe`. */
  readonly typeId: string;
  readonly category: string;
  /** The pin type's label, e.g. `Café`. */
  readonly label: string;
  /** Its category's label, e.g. `Food and Drink`. */
  readonly categoryTitle: string;
}

export type PickTarget = ColorTarget | PinTarget;

/** The bits of a MapLibre rendered feature that picking needs. */
export interface PickedFeature {
  readonly layer: { readonly id: string };
  readonly properties?: Readonly<Record<string, unknown>> | null;
}

const layerById = new Map<string, StyledLayer>(mapLayers.map((l) => [l.layer.id, l]));

const colorInfo = new Map<ColorId, { label: string; categoryTitle: string; variants: boolean }>(
  categories.flatMap((c) =>
    c.groups.flatMap((g) =>
      g.items.map((it) => [`c${c.num}.${it.key}`, { label: it.label, categoryTitle: c.title, variants: hasVariants(c) }] as const),
    ),
  ),
);

const pinCategoryOfLayer = new Map<string, string>(poiPinCategories.map((c) => [pinLayerId(c), c]));

/** `category → subclass → pin type` for the pin types the map data has. */
const typeBySubclass = new Map<string, Map<string, string>>();
for (const t of pinTypes) {
  const subclass = pinSubclass[t.id];
  if (subclass === undefined) continue;
  const bySubclass = typeBySubclass.get(t.category) ?? new Map<string, string>();
  bySubclass.set(subclass, t.id);
  typeBySubclass.set(t.category, bySubclass);
}

const pinTypeById = new Map(pinTypes.map((t) => [t.id, t]));
const pinCategoryById = new Map(pinCategories.map((c) => [c.id, c]));

function colorTarget(id: ColorId, zoom: number): ColorTarget | null {
  const info = colorInfo.get(id);
  if (!info) return null;
  const [num, key] = splitColorId(id);
  return { kind: 'color', id, num, key, label: info.label, categoryTitle: info.categoryTitle, lowZoom: info.variants && zoom < LOW_ZOOM_BELOW };
}

function pinTarget(typeId: string): PinTarget | null {
  const type = pinTypeById.get(typeId);
  const category = type && pinCategoryById.get(type.category);
  if (!type || !category) return null;
  return { kind: 'pin', typeId, category: category.id, label: type.label, categoryTitle: category.label };
}

/** The colour a binding gives this feature (a `match` reads its property). */
function bindingColor(binding: ColorBinding, properties: Readonly<Record<string, unknown>>): ColorId {
  if (typeof binding === 'string') return binding;
  const value = properties[binding.property];
  const hit = binding.cases.find(([values]) => typeof value === 'string' && values.includes(value));
  return hit ? hit[1] : binding.fallback;
}

/** Label halos: rarely what a pick is after, so they come after the other colours. */
const isHalo = (t: PickTarget) => t.kind === 'color' && /halo$/i.test(t.label);

/**
 * The settings behind [features] (top-most first), seen at [zoom]: for
 * each feature its pin type (when it is a pin), then every colour its layer
 * paints it with, in the layer's order. Each target is listed once, where
 * it first appears. Label halos follow the rest. When no area is under the
 * pointer, the land colour comes last: it's what shows there.
 */
export function pickTargets(features: readonly PickedFeature[], zoom: number): PickTarget[] {
  const out: PickTarget[] = [];
  const seen = new Set<string>();
  const add = (t: PickTarget | null) => {
    if (!t) return;
    const k = t.kind === 'color' ? t.id : `pin:${t.typeId}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(t);
  };
  let area = false;

  for (const f of features) {
    const styled = layerById.get(f.layer.id);
    if (!styled) continue;
    const properties = f.properties ?? {};

    const pinCategory = pinCategoryOfLayer.get(f.layer.id);
    if (pinCategory !== undefined) {
      const subclass = properties.subclass;
      const typeId = typeof subclass === 'string' ? typeBySubclass.get(pinCategory)?.get(subclass) : undefined;
      if (typeId !== undefined) add(pinTarget(typeId));
      add(colorTarget(pinColorId(pinCategory), zoom));
    } else if (f.layer.id === MARKER_LAYER || f.layer.id === MARKER_NAME_LAYER) {
      add(pinTarget(MARKER_TYPE));
    }

    for (const binding of Object.values(styled.colors)) add(colorTarget(bindingColor(binding, properties), zoom));
    if (styled.layer.type === 'fill') area = true;
  }

  const sorted = [...out.filter((t) => !isHalo(t)), ...out.filter(isHalo)];
  if (!area) {
    const land = colorTarget(BACKGROUND_COLOR, zoom);
    if (land && !seen.has(land.id)) sorted.push(land);
  }
  return sorted;
}
