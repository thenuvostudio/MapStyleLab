/**
 * Pins on the map: one symbol layer per pin category over the OpenMapTiles
 * `poi` layer, plus the "My markers" layer over the demo data.
 *
 * A pin type matches POIs by their OSM `subclass`. Which pins show, and
 * from which zoom, lives in each layer's filter; from which zoom names show
 * lives in its `text-field`. Both are rebuilt from the pin settings, so a
 * settings change is one `setFilter` / `setLayoutProperty` call per layer.
 *
 * Icons are a disc in the category colour with the type's initial, drawn
 * by map/pinIcons.ts.
 */
import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl';

import { markersCategory, NO_NAME, pinCategories, pinTypesOf, type PinType } from '../data/pins';
import type { PinState } from '../io/styleXml';
import type { ColorId } from './colorBindings';

/** OpenMapTiles `poi.subclass` of each pin type that the map data has. */
export const pinSubclass: Readonly<Record<string, string>> = {
  'amenity=restaurant': 'restaurant',
  'amenity=cafe': 'cafe',
  'amenity=fast_food': 'fast_food',
  'amenity=pub': 'pub',
  'amenity=bar': 'bar',
  'amenity=ice_cream': 'ice_cream',
  'shop=supermarket': 'supermarket',
  'shop=mall': 'mall',
  'shop=department_store': 'department_store',
  'shop=convenience': 'convenience',
  'shop=bakery': 'bakery',
  'shop=butcher': 'butcher',
  'shop=greengrocer': 'greengrocer',
  'amenity=library': 'library',
  'amenity=post_office': 'post_office',
  'amenity=bank': 'bank',
  'amenity=pharmacy': 'pharmacy',
  'amenity=parking': 'parking',
  'amenity=bicycle_parking': 'bicycle_parking',
  'amenity=charging_station': 'charging_station',
  'barrier=toll_booth': 'toll_booth',
  'amenity=drinking_water': 'drinking_water',
  'amenity=toilets': 'toilets',
  'tourism=hotel': 'hotel',
  'tourism=museum': 'museum',
  'tourism=viewpoint': 'viewpoint',
  'tourism=camp_site': 'camp_site',
  'historic=monument': 'monument',
  'historic=castle': 'castle',
};

const NOT_IN_DATA = "Not on this map: OpenMapTiles data doesn't include it.";

/** Pin types the map can't show, with the reason (shown in the Pins cards). */
export const unavailablePins: Readonly<Record<string, string>> = {
  'amenity=parking_space': NOT_IN_DATA,
  'highway=traffic_signals': NOT_IN_DATA,
  'highway=crossing': NOT_IN_DATA,
  'highway=speed_camera': NOT_IN_DATA,
  'amenity=fountain': NOT_IN_DATA,
  'historic=memorial': NOT_IN_DATA,
};

/** Every subclass some pin type covers; other POIs keep the plain POI labels. */
export const pinnedSubclasses: readonly string[] = Object.values(pinSubclass);

export const pinLayerId = (category: string): string => `pin-${category}`;
export const pinImageId = (typeId: string): string => `pin:${typeId}`;

/** Colour id (`c14.poi-food`) of a pin category. */
export const pinColorId = (category: string): ColorId => {
  const cat = pinCategories.find((c) => c.id === category);
  if (!cat) throw new RangeError(`Unknown pin category ${category}`);
  return `c${cat.colorId}`;
};

export type PinLookup = (id: string) => PinState;

/** Pin categories drawn from map POIs (all but My markers). */
export const poiPinCategories: readonly string[] = pinCategories
  .map((c) => c.id)
  .filter((id) => id !== markersCategory && pinTypesOf(id).some((t) => t.id in pinSubclass));

const mappedTypes = (category: string): PinType[] => pinTypesOf(category).filter((t) => t.id in pinSubclass);

const points: FilterSpecification = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false];
const nameField: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name']];
const NONE: FilterSpecification = ['boolean', false];

/**
 * Shown pins of [category] by the zoom they start from:
 * `zoom >= 14 && subclass in [restaurant]  ||  zoom >= 15 && subclass in [cafe, fast_food] ...`
 */
export function poiPinFilter(category: string, pinOf: PinLookup): FilterSpecification {
  const byZoom = new Map<number, string[]>();
  for (const t of mappedTypes(category)) {
    const s = pinOf(t.id);
    if (s.on) byZoom.set(s.pinZoom, [...(byZoom.get(s.pinZoom) ?? []), pinSubclass[t.id]]);
  }
  if (byZoom.size === 0) return NONE;
  const any = [...byZoom]
    .sort(([a], [b]) => a - b)
    .map(([z, subclasses]) => ['all', ['>=', ['zoom'], z], ['match', ['get', 'subclass'], subclasses, true, false]]);
  return ['all', points, ['any', ...any]] as unknown as FilterSpecification;
}

/** Zoom levels at which some name in [states] switches on. */
const nameStops = (states: readonly PinState[]): number[] =>
  [...new Set(states.filter((s) => s.on && s.nameZoom !== NO_NAME).map((s) => s.nameZoom))].sort((a, b) => a - b);

/**
 * The name of each POI from its type's name zoom: a top-level zoom `step`
 * whose value at each stop names the subclasses whose names are on by then.
 */
export function poiNameField(category: string, pinOf: PinLookup): ExpressionSpecification | string {
  const types = mappedTypes(category);
  const stops = nameStops(types.map((t) => pinOf(t.id)));
  if (stops.length === 0) return '';
  const at = (z: number) => {
    const named = types.filter((t) => {
      const s = pinOf(t.id);
      return s.on && s.nameZoom !== NO_NAME && s.nameZoom <= z;
    });
    return ['match', ['get', 'subclass'], named.map((t) => pinSubclass[t.id]), nameField, ''];
  };
  return ['step', ['zoom'], '', ...stops.flatMap((z) => [z, at(z)])] as unknown as ExpressionSpecification;
}

/** The icon of each POI: its pin type's image. */
export const poiIconImage = (category: string): ExpressionSpecification =>
  [
    'match',
    ['get', 'subclass'],
    ...mappedTypes(category).flatMap((t) => [pinSubclass[t.id], pinImageId(t.id)]),
    '',
  ] as unknown as ExpressionSpecification;

export const MARKER_TYPE = 'marker';

/** My markers: shown from their pin zoom when on. */
export function markerFilter(pinOf: PinLookup): FilterSpecification {
  const s = pinOf(MARKER_TYPE);
  if (!s.on) return NONE;
  return ['all', ['==', ['get', 'kind'], 'marker'], ['>=', ['zoom'], s.pinZoom]] as FilterSpecification;
}

export function markerNameField(pinOf: PinLookup): ExpressionSpecification | string {
  const s = pinOf(MARKER_TYPE);
  if (!s.on || s.nameZoom === NO_NAME) return '';
  return ['step', ['zoom'], '', s.nameZoom, ['get', 'name']] as ExpressionSpecification;
}

export const MARKER_LAYER = 'demo-markers';
export const MARKER_NAME_LAYER = 'demo-marker-names';

/** Every layer that pins drive: layer id → its filter and text field now. */
export function pinLayerSettings(
  pinOf: PinLookup,
): { layerId: string; filter: FilterSpecification; textField: ExpressionSpecification | string | null }[] {
  return [
    ...poiPinCategories.map((c) => ({
      layerId: pinLayerId(c),
      filter: poiPinFilter(c, pinOf),
      textField: poiNameField(c, pinOf),
    })),
    { layerId: MARKER_LAYER, filter: markerFilter(pinOf), textField: null },
    { layerId: MARKER_NAME_LAYER, filter: markerFilter(pinOf), textField: markerNameField(pinOf) },
  ];
}

/** The bit of a MapLibre map that pin updates need. */
export interface PinnableMap {
  setFilter(layerId: string, filter: FilterSpecification | null): unknown;
  setLayoutProperty(layerId: string, prop: string, value: unknown): unknown;
}

/** Re-applies every pin layer's filter and names. */
export function applyPins(map: PinnableMap, pinOf: PinLookup): void {
  for (const { layerId, filter, textField } of pinLayerSettings(pinOf)) {
    map.setFilter(layerId, filter);
    if (textField !== null) map.setLayoutProperty(layerId, 'text-field', textField);
  }
}
