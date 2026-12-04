/**
 * The map's layers, generated for the editor: every colour the OpenMapTiles
 * data can show gets its own layer (or a `match` case inside one), so
 * changing a colour in the editor changes exactly those features.
 *
 * Order is bottom to top. Layout values (widths, fonts, sizes) follow
 * OpenFreeMap's "liberty" style so the map looks familiar.
 *
 * Data reference: https://openmaptiles.org/schema/
 */
import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';

import type { ColorBinding, ColorId } from './colorBindings';
import {
  MARKER_LAYER,
  MARKER_NAME_LAYER,
  pinLayerId,
  pinnedSubclasses,
  poiIconImage,
  poiPinCategories,
} from './pinLayers';

export interface StyledLayer {
  readonly layer: LayerSpecification;
  /** Paint property (e.g. `fill-color`) → which editor colour drives it. */
  readonly colors: Readonly<Record<string, ColorBinding>>;
}

export const SOURCE = 'openmaptiles';
export const DEMO_SOURCE = 'demo';

type Paint = Record<string, unknown>;
type Layout = Record<string, unknown>;

interface Extra {
  minzoom?: number;
  maxzoom?: number;
  paint?: Paint;
  layout?: Layout;
  source?: string;
}

const eq = (prop: string, value: string | number): FilterSpecification => ['==', ['get', prop], value];
const isIn = (prop: string, values: readonly string[]): FilterSpecification => [
  'match',
  ['get', prop],
  [...values],
  true,
  false,
];
const all = (...f: FilterSpecification[]): FilterSpecification => ['all', ...f] as FilterSpecification;
const polygons: FilterSpecification = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false];
const lines: FilterSpecification = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false];
const points: FilterSpecification = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false];
/** Placeholder filter for layers whose filter comes from the pin settings. */
const NO_PINS: FilterSpecification = ['boolean', false];

function make(
  type: 'fill' | 'line' | 'symbol' | 'circle',
  id: string,
  sourceLayer: string | null,
  filter: FilterSpecification | null,
  colors: Record<string, ColorBinding>,
  extra: Extra = {},
): StyledLayer {
  const layer: Record<string, unknown> = { id, type, source: extra.source ?? SOURCE };
  if (sourceLayer) layer['source-layer'] = sourceLayer;
  if (filter) layer.filter = filter;
  if (extra.minzoom !== undefined) layer.minzoom = extra.minzoom;
  if (extra.maxzoom !== undefined) layer.maxzoom = extra.maxzoom;
  if (extra.layout) layer.layout = extra.layout;
  // colours are filled in by buildStyle; keep a placeholder so the order is stable
  layer.paint = { ...extra.paint };
  return { layer: layer as unknown as LayerSpecification, colors };
}

const fill = (id: string, sourceLayer: string, filter: FilterSpecification | null, color: ColorId, extra?: Extra) =>
  make('fill', id, sourceLayer, filter, { 'fill-color': color }, extra);

const line = (
  id: string,
  sourceLayer: string,
  filter: FilterSpecification | null,
  color: ColorBinding,
  width: ExpressionSpecification | number,
  extra: Extra = {},
) =>
  make('line', id, sourceLayer, filter, { 'line-color': color }, {
    ...extra,
    paint: { 'line-width': width, ...extra.paint },
    layout: { 'line-join': 'round', ...extra.layout },
  });

const zoomWidth = (base: number, ...stops: number[]): ExpressionSpecification =>
  ['interpolate', ['exponential', base], ['zoom'], ...stops] as ExpressionSpecification;

/** The name, in Latin script where there is one (as in liberty). */
const nameField: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name']];

const REGULAR = ['Noto Sans Regular'];
const BOLD = ['Noto Sans Bold'];
const ITALIC = ['Noto Sans Italic'];

// ---------------------------------------------------------------- areas

const landcover = (id: string, subclasses: readonly string[], color: ColorId, extra?: Extra) =>
  fill(id, 'landcover', isIn('subclass', subclasses), color, extra);
const landuse = (id: string, classes: readonly string[], color: ColorId, extra?: Extra) =>
  fill(id, 'landuse', isIn('class', classes), color, extra);

const areaLayers: StyledLayer[] = [
  landuse('landuse-residential', ['residential'], 'c1.residential', { paint: { 'fill-opacity': 0.7 } }),
  landcover('landcover-farmland', ['farmland', 'farm'], 'c3.farmland'),
  landcover('landcover-orchard', ['orchard', 'plant_nursery'], 'c3.orchard'),
  landcover('landcover-vineyard', ['vineyard'], 'c3.vineyard'),
  landcover('landcover-meadow', ['meadow', 'wet_meadow', 'grassland'], 'c3.meadow'),
  landcover('landcover-heath', ['heath', 'scrub', 'shrubbery', 'fell', 'tundra'], 'c3.heath'),
  landcover('landcover-grass', ['grass'], 'c3.grass'),
  landcover('landcover-village-green', ['village_green'], 'c3.village-green'),
  landcover('landcover-garden', ['garden', 'flowerbed'], 'c3.garden'),
  landcover('landcover-allotments', ['allotments'], 'c5.lu-allotments'),
  landcover('landcover-park', ['park', 'recreation_ground'], 'c3.park'),
  landcover('landcover-golf', ['golf_course'], 'c6.golf'),
  landcover('landcover-wood', ['wood', 'forest'], 'c3.wood'),
  fill('landcover-sand', 'landcover', eq('class', 'sand'), 'c3.sand'),
  landuse('landuse-cemetery', ['cemetery'], 'c3.cemetery'),
  landuse('landuse-industrial', ['industrial'], 'c5.lu-industrial'),
  landuse('landuse-commercial', ['commercial'], 'c5.lu-commercial'),
  landuse('landuse-retail', ['retail'], 'c5.lu-retail'),
  landuse('landuse-garages', ['garages'], 'c5.lu-garages'),
  landuse('landuse-railway', ['railway', 'bus_station'], 'c5.lu-railway'),
  landuse('landuse-education', ['school', 'university', 'college', 'kindergarten'], 'c5.lu-education'),
  landuse('landuse-hospital', ['hospital'], 'c5.lu-hospital'),
  landuse('landuse-military', ['military'], 'c5.lu-military'),
  landuse('landuse-stadium', ['stadium'], 'c6.stadium'),
  landuse('landuse-theme-park', ['theme_park', 'zoo'], 'c6.theme-park'),
  landuse('landuse-pitch', ['pitch'], 'c6.pitch'),
  landuse('landuse-track', ['track'], 'c6.track'),
  landuse('landuse-playground', ['playground'], 'c6.playground'),
  line('landcover-park-outline', 'landcover', isIn('subclass', ['park']), 'c3.park-outline', 1, { minzoom: 14 }),
  fill('park-reserve', 'park', all(polygons, isIn('class', ['nature_reserve', 'protected_area'])), 'c3.reserve', {
    paint: { 'fill-opacity': 0.15 },
  }),
  line('park-reserve-outline', 'park', isIn('class', ['nature_reserve', 'protected_area']), 'c3.reserve', 1.2, {
    paint: { 'line-opacity': 0.6 },
  }),
  fill('park-national', 'park', all(polygons, eq('class', 'national_park')), 'c15.national-park', {
    paint: { 'fill-opacity': 0.15 },
  }),
  line('park-national-outline', 'park', eq('class', 'national_park'), 'c15.national-park', 1.5, {
    paint: { 'line-dasharray': [3, 1.5] },
  }),
  line('park-aboriginal-outline', 'park', eq('class', 'aboriginal_lands'), 'c15.aboriginal', 1.5, {
    paint: { 'line-dasharray': [3, 1.5] },
  }),
];

// ---------------------------------------------------------------- water & aeroways

const waterLayers: StyledLayer[] = [
  fill('water', 'water', ['!=', ['get', 'brunnel'], 'tunnel'], 'c2.water'),
  line('waterway-river', 'waterway', all(isIn('class', ['river', 'canal']), ['!=', ['get', 'brunnel'], 'tunnel']), 'c2.water', zoomWidth(1.2, 10, 0.8, 20, 6), {
    layout: { 'line-cap': 'round' },
  }),
  line('waterway-other', 'waterway', all(isIn('class', ['stream', 'ditch', 'drain']), ['!=', ['get', 'brunnel'], 'tunnel']), 'c2.water', zoomWidth(1.3, 13, 0.5, 20, 4), {
    layout: { 'line-cap': 'round' },
  }),
  fill('aeroway-aerodrome', 'aeroway', all(polygons, eq('class', 'aerodrome')), 'c7.aerodrome', { minzoom: 10 }),
  fill('aeroway-apron', 'aeroway', all(polygons, eq('class', 'apron')), 'c7.apron', { minzoom: 12 }),
  line('aeroway-runway', 'aeroway', all(lines, eq('class', 'runway')), 'c7.taxiway', zoomWidth(1.2, 11, 3, 20, 16), {
    minzoom: 11,
  }),
  line('aeroway-taxiway', 'aeroway', all(lines, eq('class', 'taxiway')), 'c7.taxiway', zoomWidth(1.2, 11, 0.5, 20, 6), {
    minzoom: 11,
  }),
  fill('pier-area', 'transportation', all(polygons, eq('class', 'pier')), 'c2.pier'),
  line('pier-line', 'transportation', all(lines, eq('class', 'pier')), 'c2.pier', zoomWidth(1.2, 15, 1, 20, 8)),
];

const buildingLayers: StyledLayer[] = [
  make(
    'fill',
    'building',
    'building',
    null,
    { 'fill-color': 'c4.building', 'fill-outline-color': 'c4.building-outline' },
    { minzoom: 13, paint: { 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 15, 1] } },
  ),
];

// ---------------------------------------------------------------- roads

interface RoadKind {
  readonly key: string;
  readonly filter: FilterSpecification;
  readonly fill: ColorId;
  readonly casing: ColorId;
  readonly width: ExpressionSpecification;
  readonly casingWidth: ExpressionSpecification;
  readonly minzoom?: number;
  readonly dashed?: boolean;
}

const notRamp: FilterSpecification = ['!=', ['get', 'ramp'], 1];
const majorWidth = zoomWidth(1.2, 5, 0, 7, 1, 20, 18);
const majorCasing = zoomWidth(1.2, 5, 0.4, 6, 0.7, 7, 1.75, 20, 22);
const midWidth = zoomWidth(1.2, 6.5, 0, 8, 0.5, 20, 13);
const midCasing = zoomWidth(1.2, 8, 1.5, 20, 17);
const minorWidth = zoomWidth(1.2, 13.5, 0, 14, 2.5, 20, 18);
const minorCasing = zoomWidth(1.2, 12, 0.5, 13, 1, 14, 4, 20, 20);
const serviceWidth = zoomWidth(1.2, 15.5, 0, 16, 2, 20, 7.5);
const serviceCasing = zoomWidth(1.2, 15, 1, 16, 4, 20, 11);

/** Road kinds, widest last so wide roads draw over narrow ones. */
const roadKinds: RoadKind[] = [
  {
    key: 'driveway',
    filter: all(eq('class', 'service'), eq('service', 'driveway')),
    fill: 'c8.driveway',
    casing: 'c9.c-service',
    width: serviceWidth,
    casingWidth: serviceCasing,
  },
  {
    key: 'service',
    filter: all(eq('class', 'service'), ['!=', ['get', 'service'], 'driveway']),
    fill: 'c8.service',
    casing: 'c9.c-service',
    width: serviceWidth,
    casingWidth: serviceCasing,
  },
  {
    key: 'busway',
    filter: isIn('class', ['busway', 'bus_guideway']),
    fill: 'c8.busway',
    casing: 'c9.c-service',
    width: serviceWidth,
    casingWidth: serviceCasing,
  },
  {
    key: 'pedestrian',
    filter: all(eq('class', 'path'), eq('subclass', 'pedestrian')),
    fill: 'c8.pedestrian',
    casing: 'c9.c-pedestrian',
    width: serviceWidth,
    casingWidth: serviceCasing,
    minzoom: 14,
  },
  {
    key: 'construction',
    filter: isIn('class', [
      'motorway_construction',
      'trunk_construction',
      'primary_construction',
      'secondary_construction',
      'tertiary_construction',
      'minor_construction',
      'service_construction',
    ]),
    fill: 'c8.construction',
    casing: 'c9.c-service',
    width: minorWidth,
    casingWidth: minorCasing,
    dashed: true,
  },
  {
    key: 'minor',
    filter: eq('class', 'minor'),
    fill: 'c8.residential',
    casing: 'c9.c-residential',
    width: minorWidth,
    casingWidth: minorCasing,
  },
  {
    key: 'tertiary',
    filter: eq('class', 'tertiary'),
    fill: 'c8.tertiary',
    casing: 'c9.c-tertiary',
    width: midWidth,
    casingWidth: midCasing,
  },
  {
    key: 'secondary',
    filter: eq('class', 'secondary'),
    fill: 'c8.secondary',
    casing: 'c9.c-secondary',
    width: midWidth,
    casingWidth: midCasing,
  },
  {
    key: 'primary',
    filter: eq('class', 'primary'),
    fill: 'c8.primary',
    casing: 'c9.c-primary',
    width: majorWidth,
    casingWidth: majorCasing,
  },
  {
    key: 'trunk',
    filter: eq('class', 'trunk'),
    fill: 'c8.trunk',
    casing: 'c9.c-trunk',
    width: majorWidth,
    casingWidth: majorCasing,
  },
  {
    key: 'motorway',
    filter: all(eq('class', 'motorway'), notRamp),
    fill: 'c8.motorway',
    casing: 'c9.c-motorway',
    width: majorWidth,
    casingWidth: majorCasing,
    minzoom: 5,
  },
  {
    key: 'motorway-link',
    filter: all(eq('class', 'motorway'), ['==', ['get', 'ramp'], 1]),
    fill: 'c8.motorway',
    casing: 'c9.c-motorway',
    width: zoomWidth(1.2, 12.5, 0, 13, 1.5, 14, 2.5, 20, 11.5),
    casingWidth: zoomWidth(1.2, 12, 1, 13, 3, 14, 4, 20, 15),
    minzoom: 12,
  },
];

interface PathKind {
  readonly key: string;
  readonly filter: FilterSpecification;
  readonly color: ColorId;
  readonly dash: number[];
}

const pathKinds: PathKind[] = [
  { key: 'track', filter: eq('class', 'track'), color: 'c10.track', dash: [3, 1.5] },
  {
    key: 'footway',
    filter: all(eq('class', 'path'), isIn('subclass', ['footway', 'corridor', 'platform'])),
    color: 'c10.footway',
    dash: [1, 0.8],
  },
  { key: 'path', filter: all(eq('class', 'path'), eq('subclass', 'path')), color: 'c10.path', dash: [2, 1] },
  { key: 'cycleway', filter: all(eq('class', 'path'), eq('subclass', 'cycleway')), color: 'c10.cycleway', dash: [2, 1] },
  { key: 'bridleway', filter: all(eq('class', 'path'), eq('subclass', 'bridleway')), color: 'c10.bridleway', dash: [2, 1] },
  { key: 'steps', filter: all(eq('class', 'path'), eq('subclass', 'steps')), color: 'c10.steps', dash: [0.6, 0.4] },
];

const tunnelOpacity: ExpressionSpecification = ['case', ['==', ['get', 'brunnel'], 'tunnel'], 0.45, 1];

/** Casings, fills, paths and rail for roads on the ground (and in tunnels), or on bridges. */
function roadLayers(level: 'ground' | 'bridge'): StyledLayer[] {
  const where: FilterSpecification =
    level === 'bridge' ? eq('brunnel', 'bridge') : ['!=', ['get', 'brunnel'], 'bridge'];
  const opacity = level === 'ground' ? { 'line-opacity': tunnelOpacity } : {};
  const out: StyledLayer[] = [];
  for (const r of roadKinds) {
    out.push(
      line(`${level}-${r.key}-casing`, 'transportation', all(lines, where, r.filter), r.casing, r.casingWidth, {
        minzoom: r.minzoom,
        paint: { ...opacity, ...(r.dashed ? { 'line-dasharray': [2, 1] } : {}) },
        layout: { 'line-cap': 'butt' },
      }),
    );
  }
  for (const r of roadKinds) {
    out.push(
      line(`${level}-${r.key}`, 'transportation', all(lines, where, r.filter), r.fill, r.width, {
        minzoom: r.minzoom,
        paint: opacity,
        layout: { 'line-cap': 'round' },
      }),
    );
  }
  for (const p of pathKinds) {
    out.push(
      line(`${level}-path-${p.key}`, 'transportation', all(lines, where, p.filter), p.color, zoomWidth(1.2, 14, 1, 20, 4), {
        minzoom: 14,
        paint: { ...opacity, 'line-dasharray': p.dash },
      }),
    );
  }
  const railWidth = zoomWidth(1.4, 14, 0.4, 15, 0.75, 20, 2);
  out.push(
    line(`${level}-rail`, 'transportation', all(where, eq('class', 'rail')), 'c11.rail', railWidth, { paint: opacity }),
    line(`${level}-rail-hatching`, 'transportation', all(where, eq('class', 'rail')), 'c11.rail', zoomWidth(1.4, 14.5, 0, 15, 3, 20, 8), {
      paint: { ...opacity, 'line-dasharray': [0.2, 8] },
    }),
    line(`${level}-subway`, 'transportation', all(where, eq('class', 'transit'), eq('subclass', 'subway')), 'c11.subway', railWidth, {
      paint: { ...opacity, 'line-dasharray': level === 'ground' ? [3, 2] : [1, 0] },
    }),
    line(`${level}-transit`, 'transportation', all(where, eq('class', 'transit'), ['!=', ['get', 'subclass'], 'subway']), 'c11.rail', railWidth, {
      paint: opacity,
    }),
  );
  return out;
}

const ferryLayer = line('ferry', 'transportation', eq('class', 'ferry'), 'c11.ferry', zoomWidth(1.2, 10, 0.8, 20, 2.5), {
  paint: { 'line-dasharray': [3, 2] },
});

/** Optional road information drawn over the roads (category 16). */
const overlayLayers: StyledLayer[] = [
  line('overlay-access-private', 'transportation', all(lines, eq('access', 'no')), 'c16.acc-private', zoomWidth(1.2, 15, 1, 20, 4), {
    minzoom: 15,
    paint: { 'line-dasharray': [1, 2], 'line-opacity': 0.9 },
  }),
  line('overlay-toll', 'transportation', all(lines, ['==', ['get', 'toll'], 1]), 'c16.toll', zoomWidth(1.2, 10, 1, 20, 5), {
    paint: { 'line-dasharray': [2, 2] },
  }),
  line('overlay-unpaved', 'transportation', all(lines, eq('surface', 'unpaved'), ['!=', ['get', 'class'], 'path']), 'c16.surf-unpaved', zoomWidth(1.2, 14, 1, 20, 3), {
    minzoom: 14,
    paint: { 'line-dasharray': [1, 1.5] },
  }),
];

const onewayLayers: StyledLayer[] = [1, -1].map((dir) =>
  make('symbol', dir === 1 ? 'oneway' : 'oneway-opposite', 'transportation', all(lines, ['==', ['get', 'oneway'], dir]), {
    'text-color': 'c17.oneway',
  }, {
    minzoom: 16,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 90,
      'text-field': dir === 1 ? '→' : '←',
      'text-font': REGULAR,
      'text-size': 12,
      'text-keep-upright': false,
      'text-allow-overlap': true,
    },
  }),
);

const boundaryLayers: StyledLayer[] = [
  line(
    'boundary-inner',
    'boundary',
    all(['>=', ['get', 'admin_level'], 5], ['!=', ['get', 'maritime'], 1]),
    'c15.admin-inner',
    zoomWidth(1, 8, 0.6, 14, 1.5),
    { minzoom: 8, paint: { 'line-dasharray': [2, 2], 'line-opacity': 0.6 } },
  ),
  line(
    'boundary-outer',
    'boundary',
    all(['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]),
    'c15.admin-outer',
    zoomWidth(1, 3, 1, 5, 1.2, 12, 3),
    { paint: { 'line-dasharray': [3, 1, 1, 1] } },
  ),
];

// ---------------------------------------------------------------- demo overlays

/**
 * Category 17 colours belong to things the app draws (route, GPX track,
 * markers), not to map data. A small sample route around downtown
 * Vancouver shows them.
 */
const demoLayers: StyledLayer[] = [
  line('demo-gpx', '', eq('kind', 'gpx'), 'c17.gpx', zoomWidth(1.2, 10, 2, 18, 5), {
    source: DEMO_SOURCE,
    paint: { 'line-opacity': 0.85 },
    layout: { 'line-cap': 'round' },
  }),
  line('demo-route', '', eq('kind', 'route'), 'c17.route', zoomWidth(1.2, 10, 3, 18, 8), {
    source: DEMO_SOURCE,
    paint: { 'line-opacity': 0.85 },
    layout: { 'line-cap': 'round' },
  }),
  // filters (and the name layer's text) come from the pin settings, see pinLayers.ts
  make('circle', MARKER_LAYER, null, NO_PINS, { 'circle-color': 'c17.marker' }, {
    source: DEMO_SOURCE,
    paint: { 'circle-radius': 7, 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' },
  }),
  make('symbol', MARKER_NAME_LAYER, null, NO_PINS, { 'text-color': 'c17.marker' }, {
    source: DEMO_SOURCE,
    layout: { 'text-field': '', 'text-font': BOLD, 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 0.8] },
    paint: { 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  }),
];

// ---------------------------------------------------------------- labels

const halo = (width = 1.2) => ({ 'text-halo-width': width, 'text-halo-blur': 0.5 });

const label = (
  id: string,
  sourceLayer: string,
  filter: FilterSpecification | null,
  text: ColorBinding,
  haloColor: ColorBinding,
  layout: Layout,
  extra: Extra = {},
) =>
  make('symbol', id, sourceLayer, filter, { 'text-color': text, 'text-halo-color': haloColor }, {
    ...extra,
    layout: { 'text-field': nameField, ...layout },
    paint: { ...halo(), ...extra.paint },
  });

const roadLabel = (key: string, classes: readonly string[], color: ColorId, minzoom: number) =>
  label(`label-road-${key}`, 'transportation_name', all(lines, isIn('class', classes)), color, 'c12.rl-halo', {
    'symbol-placement': 'line',
    'text-font': REGULAR,
    'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11, 16, 13],
    'text-rotation-alignment': 'map',
  }, { minzoom });

/** POI label colours by POI class (OpenMapTiles `poi.class`). */
const poiGroups: [classes: string[], text: ColorId, halo: ColorId][] = [
  [['restaurant', 'fast_food', 'cafe', 'bar', 'beer', 'ice_cream', 'food_court'], 'c14.poi-food', 'c14.poi-food-h'],
  [
    [
      'shop', 'grocery', 'clothing_store', 'alcohol_shop', 'bakery', 'butcher', 'car', 'bicycle', 'florist',
      'furniture', 'jewelry', 'mobile_phone', 'music', 'hairdresser', 'books', 'gift', 'shoe', 'toys', 'hardware',
      'electronics', 'stationery', 'optician', 'laundry', 'beauty',
    ],
    'c14.poi-shop',
    'c14.poi-shop-h',
  ],
  [['pitch', 'sports_centre', 'stadium', 'swimming_pool', 'swimming', 'golf', 'ice_rink', 'fitness'], 'c14.poi-sport', 'c14.poi-sport-h'],
  [['attraction', 'museum', 'art_gallery', 'zoo', 'aquarium', 'viewpoint', 'information', 'theatre', 'cinema'], 'c14.poi-tourism', 'c14.poi-tourism-h'],
  [['lodging', 'campsite', 'hotel', 'hostel', 'motel'], 'c14.poi-accom', 'c14.poi-accom-h'],
  [['monument', 'castle', 'historic', 'memorial', 'ruins', 'archaeological_site', 'wayside_shrine'], 'c14.poi-historic', 'c14.poi-historic-h'],
];

const poiText: ColorBinding = {
  property: 'class',
  cases: poiGroups.map(([classes, text]) => [classes, text] as const),
  fallback: 'c14.poi-amenity',
};
const poiHalo: ColorBinding = {
  property: 'class',
  cases: poiGroups.map(([classes, , h]) => [classes, h] as const),
  fallback: 'c14.poi-amenity-h',
};

/** POIs no pin type covers (schools, places of worship…) keep liberty-style labels. */
const notPinned = ['!', isIn('subclass', pinnedSubclasses)] as FilterSpecification;

const poiLabel = (id: string, rank: FilterSpecification, minzoom: number) =>
  label(id, 'poi', all(points, notPinned, rank), poiText, poiHalo, {
    'icon-image': ['match', ['get', 'subclass'], ['florist', 'furniture'], ['get', 'subclass'], ['get', 'class']],
    'text-anchor': 'top',
    'text-font': ITALIC,
    'text-max-width': 9,
    'text-offset': [0, 0.6],
    'text-size': 12,
  }, { minzoom });

/** One layer per pin category; its filter and names come from the pin settings. */
const pinLayers: StyledLayer[] = poiPinCategories.map((category) =>
  label(pinLayerId(category), 'poi', NO_PINS, poiText, poiHalo, {
    'icon-image': poiIconImage(category),
    'text-field': '',
    'text-anchor': 'top',
    'text-font': ITALIC,
    'text-max-width': 9,
    'text-offset': [0, 0.9],
    'text-size': 12,
    'text-optional': true,
    'symbol-sort-key': ['get', 'rank'],
  }),
);

const placeLabel = (id: string, classes: readonly string[], color: ColorId, layout: Layout, extra?: Extra) =>
  label(id, 'place', isIn('class', classes), color, 'c2.water-halo', layout, extra);

const labelLayers: StyledLayer[] = [
  label('label-waterway', 'waterway', lines, 'c2.water-label', 'c2.water-halo', {
    'symbol-placement': 'line',
    'symbol-spacing': 350,
    'text-font': ITALIC,
    'text-letter-spacing': 0.2,
    'text-size': 13,
  }, { minzoom: 12 }),
  label('label-water', 'water_name', null, 'c13.pl-water', 'c2.water-halo', {
    'text-font': ITALIC,
    'text-letter-spacing': 0.2,
    'text-max-width': 5,
    'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 8, 14],
  }),
  label('label-park', 'park', points, 'c13.pl-park', 'c2.water-halo', {
    'text-font': ITALIC,
    'text-max-width': 8,
    'text-size': 12,
  }, { minzoom: 11 }),
  make('symbol', 'label-housenumber', 'housenumber', null, { 'text-color': 'c13.pl-building' }, {
    minzoom: 17,
    layout: { 'text-field': ['get', 'housenumber'], 'text-font': REGULAR, 'text-size': 10 },
  }),
  roadLabel('minor', ['minor', 'service', 'track'], 'c12.rl-residential', 15),
  roadLabel('tertiary', ['tertiary'], 'c12.rl-tertiary', 13),
  roadLabel('secondary', ['secondary'], 'c12.rl-secondary', 12.5),
  roadLabel('primary', ['primary'], 'c12.rl-primary', 12.2),
  roadLabel('trunk', ['trunk'], 'c12.rl-trunk', 12),
  roadLabel('motorway', ['motorway'], 'c12.rl-motorway', 11),
  poiLabel('label-poi-r20', ['>=', ['get', 'rank'], 20], 17),
  poiLabel('label-poi-r7', all(['>=', ['get', 'rank'], 7], ['<', ['get', 'rank'], 20]), 16),
  poiLabel('label-poi-r1', all(['>=', ['get', 'rank'], 1], ['<', ['get', 'rank'], 7]), 15),
  ...pinLayers,
  placeLabel('label-suburb', ['suburb', 'quarter', 'neighbourhood', 'island'], 'c13.pl-suburb', {
    'text-font': ITALIC,
    'text-letter-spacing': 0.1,
    'text-max-width': 9,
    'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 14, 12],
    'text-transform': 'uppercase',
  }, { minzoom: 11 }),
  placeLabel('label-village', ['village', 'hamlet', 'isolated_dwelling'], 'c13.pl-city', {
    'text-font': REGULAR,
    'text-max-width': 8,
    'text-size': ['interpolate', ['exponential', 1.2], ['zoom'], 7, 10, 11, 12],
  }, { minzoom: 9 }),
  placeLabel('label-town', ['town'], 'c13.pl-city', {
    'text-font': REGULAR,
    'text-max-width': 8,
    'text-size': ['interpolate', ['exponential', 1.2], ['zoom'], 7, 12, 11, 14],
  }, { minzoom: 6 }),
  placeLabel('label-city', ['city'], 'c13.pl-city', {
    'text-font': REGULAR,
    'text-max-width': 8,
    'text-size': ['interpolate', ['exponential', 1.2], ['zoom'], 4, 11, 7, 13, 11, 18],
  }, { minzoom: 3 }),
  placeLabel('label-state', ['state', 'province'], 'c13.pl-state', {
    'text-font': ITALIC,
    'text-letter-spacing': 0.2,
    'text-max-width': 9,
    'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 8, 14],
    'text-transform': 'uppercase',
  }, { minzoom: 5, maxzoom: 9 }),
  placeLabel('label-country', ['country'], 'c13.pl-country', {
    'text-font': BOLD,
    'text-max-width': 6.25,
    'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 4, 17],
  }, { maxzoom: 9 }),
];

/** Every layer above the background, bottom to top. */
export const mapLayers: readonly StyledLayer[] = [
  ...areaLayers,
  ...waterLayers,
  ...buildingLayers,
  ...roadLayers('ground'),
  ferryLayer,
  ...roadLayers('bridge'),
  ...overlayLayers,
  ...onewayLayers,
  ...boundaryLayers,
  ...demoLayers,
  ...labelLayers,
];

/** The map background is the land colour. */
export const BACKGROUND_COLOR: ColorId = 'c1.land';
