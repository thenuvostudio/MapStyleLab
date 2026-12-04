/**
 * The colours the editor can change, in 17 categories (ported from
 * lib/data/categories.dart).
 */

/** One editable colour of a category. */
export interface ColorItem {
  readonly key: string;
  readonly label: string;
  readonly defaultHex: string;
  /** Only set for categories that have a Low zoom variant. */
  readonly lowZoomHex?: string;
}

export interface ColorGroup {
  readonly title: string;
  readonly items: readonly ColorItem[];
}

export interface StyleCategory {
  readonly num: number;
  readonly title: string;
  readonly desc: string;
  readonly groups: readonly ColorGroup[];
  /** Variant names (e.g. Standard / Low zoom); absent when there is one variant. */
  readonly modes?: readonly string[];
}

function item(key: string, label: string, defaultHex: string, lowZoomHex?: string): ColorItem {
  return lowZoomHex === undefined ? { key, label, defaultHex } : { key, label, defaultHex, lowZoomHex };
}

export const hasVariants = (cat: StyleCategory): boolean => cat.modes !== undefined;

export const itemsOf = (cat: StyleCategory): ColorItem[] => cat.groups.flatMap((g) => g.items);

export const colorCountOf = (cat: StyleCategory): number => itemsOf(cat).length;

const hex6 = /^#[0-9a-fA-F]{6}$/;

/** Normalises `#rrggbb` (the `#` is optional) to lowercase. Returns null when invalid. */
export function parseHex(input: string): string | null {
  let v = input.trim();
  if (v === '') return null;
  if (!v.startsWith('#')) v = `#${v}`;
  return hex6.test(v) ? v.toLowerCase() : null;
}

/** The 17 categories from section 7 of the spec. */
export const categories: readonly StyleCategory[] = [
  {
    num: 1,
    title: 'Land & background',
    desc: 'Land background, residential and rural residential areas.',
    groups: [
      { title: 'Areas', items: [
        item('land', 'Land background', '#f2efe9'),
        item('residential', 'Residential', '#e0dfdf'),
        item('rural', 'Rural residential', '#e9e4d8'),
      ]},
    ],
  },
  {
    num: 2,
    title: 'Water',
    desc: 'Water fill, water labels and their halo, pier.',
    groups: [
      { title: 'Fill', items: [
        item('water', 'Water', '#aad3df'),
        item('pier', 'Pier', '#f2efe9'),
      ]},
      { title: 'Labels', items: [
        item('water-label', 'Water label', '#4d80b3'),
        item('water-halo', 'Label halo', '#ffffff'),
      ]},
    ],
  },
  {
    num: 3,
    title: 'Nature & green areas',
    desc:
        'Woods, parks, grass and farmland, cemeteries, orchards, sand and similar areas.',
    groups: [
      { title: 'Woods & parks', items: [
        item('wood', 'Forest / wood', '#add19e'),
        item('park', 'Park', '#c8facc'),
        item('park-outline', 'Park outline', '#8fbf93'),
        item('reserve', 'Nature reserve', '#7aa56f'),
        item('village-green', 'Village green', '#cdebb0'),
      ]},
      { title: 'Grass & open land', items: [
        item('grass', 'Grass', '#cdebb0'),
        item('meadow', 'Meadow', '#cfeca8'),
        item('heath', 'Heath', '#d6d99f'),
        item('sand', 'Desert / sand', '#f5e9c6'),
      ]},
      { title: 'Cultivated', items: [
        item('garden', 'Garden', '#cde5b0'),
        item('farmland', 'Farmland', '#eef0d5'),
        item('orchard', 'Orchard', '#aedfa3'),
        item('vineyard', 'Vineyard', '#b7dfa0'),
        item('cemetery', 'Cemetery', '#aacbaf'),
      ]},
    ],
  },
  {
    num: 4,
    title: 'Buildings',
    desc:
        'General building and outline, plus colours for specific building types.',
    groups: [
      { title: 'General', items: [
        item('building', 'Building', '#d9d0c9'),
        item('building-outline', 'Building outline', '#b8a99c'),
      ]},
      { title: 'By type', items: [
        item('b-industrial', 'Industrial', '#d4c5c9'),
        item('b-residential', 'Residential', '#e2d6c6'),
        item('b-commercial', 'Commercial', '#ecc9bd'),
        item('b-office', 'Office', '#cfcde0'),
        item('b-education', 'Educational', '#ebdca8'),
        item('b-hospital', 'Hospital', '#efc4c4'),
        item('b-church', 'Church', '#c9b49f'),
        item('b-military', 'Military', '#c3bba6'),
      ]},
    ],
  },
  {
    num: 5,
    title: 'Land use / zones',
    desc: 'Industrial, commercial, retail, campuses, grounds and other zones.',
    groups: [
      { title: 'Business', items: [
        item('lu-industrial', 'Industrial', '#ebdbe8'),
        item('lu-commercial', 'Commercial', '#f2dad9'),
        item('lu-retail', 'Retail', '#ffd6d1'),
        item('lu-garages', 'Garages', '#dfddce'),
        item('lu-port', 'Port', '#d8d3e8'),
      ]},
      { title: 'Public', items: [
        item('lu-education', 'Education campus', '#fff1ba'),
        item('lu-hospital', 'Hospital grounds', '#f6e3dc'),
        item('lu-military', 'Military', '#f3d6c6'),
      ]},
      { title: 'Other', items: [
        item('lu-construction', 'Construction', '#c7c7b4'),
        item('lu-railway', 'Railway', '#e3d8e2'),
        item('lu-allotments', 'Allotments', '#c9e1bf'),
        item('lu-landfill', 'Landfill', '#b6b592'),
      ]},
    ],
  },
  {
    num: 6,
    title: 'Leisure & sports',
    desc:
        'Sports centres, pitches, stadiums, playgrounds, golf, theme parks, resorts, tracks.',
    groups: [
      { title: 'Areas', items: [
        item('stadium', 'Stadium', '#c8ecd0'),
        item('track', 'Track', '#74dcba'),
        item('pitch', 'Pitch', '#aae0cb'),
        item('sports-centre', 'Sports centre', '#dffce2'),
        item('playground', 'Playground', '#d4f5d8'),
        item('golf', 'Golf course', '#b5e3b5'),
        item('theme-park', 'Theme park', '#f0d5e0'),
        item('resort', 'Resort', '#c9ead9'),
      ]},
    ],
  },
  {
    num: 7,
    title: 'Transport areas',
    desc: 'Parking of each kind, aerodromes, aprons, taxiways and terminals.',
    groups: [
      { title: 'Parking', items: [
        item('parking', 'Public parking', '#eeeeee'),
        item('parking-private', 'Private parking', '#e8e1d6'),
        item('parking-customers', 'Customer parking', '#e3e8ef'),
        item('parking-bicycle', 'Bicycle parking', '#e2eee0'),
      ]},
      { title: 'Aviation', items: [
        item('aerodrome', 'Aerodrome', '#e9e7e2'),
        item('apron', 'Apron', '#dadae0'),
        item('taxiway', 'Taxiway', '#bbbbcc'),
        item('terminal', 'Terminal', '#c8c2d6'),
      ]},
    ],
  },
  {
    num: 8,
    title: 'Roads (fill)',
    desc: 'Fill colour for each road class, with separate low-zoom versions.',
    modes: ['Standard', 'Low zoom'],
    groups: [
      { title: 'Major roads', items: [
        item('motorway', 'Motorway', '#e892a2', '#e66e89'),
        item('trunk', 'Trunk / highway', '#f9b29c', '#f6936f'),
        item('primary', 'Primary', '#fcd6a4', '#f4c37d'),
        item('secondary', 'Secondary', '#f7fabf', '#e9ef8f'),
        item('tertiary', 'Tertiary', '#ffffff', '#e6e0d4'),
      ]},
      { title: 'Minor roads', items: [
        item('residential', 'Residential', '#ffffff', '#ddd6c8'),
        item('service', 'Service', '#ffffff', '#ddd6c8'),
        item('driveway', 'Driveway', '#ffffff', '#e6e0d4'),
        item('pedestrian', 'Pedestrian', '#dddde8', '#c9c9d9'),
        item('busway', 'Busway', '#6699ff', '#4d80f0'),
      ]},
      { title: 'Planned', items: [
        item('construction', 'Construction road', '#ffffff', '#e6e0d4'),
        item('proposed', 'Proposed road', '#f0e0c8', '#e6d2b4'),
      ]},
    ],
  },
  {
    num: 9,
    title: 'Road outlines (casing)',
    desc: 'The outline colour drawn around each road class.',
    groups: [
      { title: 'Casing', items: [
        item('c-motorway', 'Motorway', '#dc2a67'),
        item('c-trunk', 'Trunk / highway', '#c84e2f'),
        item('c-primary', 'Primary', '#a06b00'),
        item('c-secondary', 'Secondary', '#707d05'),
        item('c-tertiary', 'Tertiary', '#8f8f8f'),
        item('c-residential', 'Residential', '#bbbbbb'),
        item('c-service', 'Service', '#bbbbbb'),
        item('c-pedestrian', 'Pedestrian', '#999999'),
      ]},
    ],
  },
  {
    num: 10,
    title: 'Paths & trails',
    desc:
        'Footways, paths, cycleways, bridleways, tracks, steps and hiking difficulty (SAC scale).',
    groups: [
      { title: 'Paths', items: [
        item('footway', 'Footway', '#fa8072'),
        item('path', 'Path', '#e0705a'),
        item('cycleway', 'Cycleway', '#2b4cff'),
        item('bridleway', 'Bridleway', '#2e8b3a'),
        item('track', 'Track', '#996600'),
        item('steps', 'Steps', '#e8604c'),
      ]},
      { title: 'Hiking difficulty (SAC)', items: [
        item('sac-1', 'T1 – Hiking', '#e6c229'),
        item('sac-2', 'T2–T3 – Mountain hiking', '#f17105'),
        item('sac-3', 'T4+ – Alpine', '#d11149'),
      ]},
    ],
  },
  {
    num: 11,
    title: 'Railways & transit',
    desc:
        'Rail, subway lines (default plus 13 named line colours) and ferry routes.',
    groups: [
      { title: 'Rail & ferry', items: [
        item('rail', 'Rail', '#707070'),
        item('subway', 'Subway (default)', '#999999'),
        item('ferry', 'Ferry route', '#5a7fd6'),
      ]},
      { title: 'Named subway lines', items: [
        item('line-1', 'Line 1', '#e32017'),
        item('line-2', 'Line 2', '#ffd300'),
        item('line-3', 'Line 3', '#00782a'),
        item('line-4', 'Line 4', '#f3a9bb'),
        item('line-5', 'Line 5', '#a0a5a9'),
        item('line-6', 'Line 6', '#9b0056'),
        item('line-7', 'Line 7', '#3a3a3a'),
        item('line-8', 'Line 8', '#003688'),
        item('line-9', 'Line 9', '#0098d4'),
        item('line-10', 'Line 10', '#95cdba'),
        item('line-11', 'Line 11', '#00a4a7'),
        item('line-12', 'Line 12', '#ee7c0e'),
        item('line-13', 'Line 13', '#94b817'),
      ]},
    ],
  },
  {
    num: 12,
    title: 'Road labels',
    desc: 'Text colours for each road class, plus label halos.',
    groups: [
      { title: 'Text', items: [
        item('rl-motorway', 'Motorway', '#7a1f33'),
        item('rl-trunk', 'Trunk / highway', '#7a3a24'),
        item('rl-primary', 'Primary', '#5c3d00'),
        item('rl-secondary', 'Secondary', '#3f4500'),
        item('rl-tertiary', 'Tertiary', '#333333'),
        item('rl-residential', 'Residential', '#555555'),
      ]},
      { title: 'Halo', items: [
        item('rl-halo', 'Label halo', '#ffffff'),
      ]},
    ],
  },
  {
    num: 13,
    title: 'Place & area labels',
    desc:
        'Country, state, city, suburb, building, park, wood, forest, water, glacier and land use labels.',
    groups: [
      { title: 'Places', items: [
        item('pl-country', 'Country', '#9e4a9e'),
        item('pl-state', 'State', '#a776a7'),
        item('pl-city', 'City / village', '#222222'),
        item('pl-suburb', 'Suburb', '#555555'),
      ]},
      { title: 'Areas', items: [
        item('pl-building', 'Building', '#665a50'),
        item('pl-park', 'Park', '#2e7d32'),
        item('pl-wood', 'Wood', '#3d6b35'),
        item('pl-forest', 'Forest', '#2f5a2a'),
        item('pl-water', 'Water', '#4d80b3'),
        item('pl-glacier', 'Glacier', '#5d8fb5'),
        item('pl-landuse', 'Land use', '#7a6a58'),
      ]},
    ],
  },
  {
    num: 14,
    title: 'POI labels',
    desc:
        'Labels for food, shops, sport, craft, tourism, accommodation, historic and other amenities, each with a halo.',
    groups: [
      { title: 'Text', items: [
        item('poi-food', 'Food', '#c77400'),
        item('poi-shop', 'Shops', '#ac39ac'),
        item('poi-sport', 'Sport', '#0d7f73'),
        item('poi-craft', 'Craft', '#8c5d2e'),
        item('poi-tourism', 'Tourism attraction', '#734a08'),
        item('poi-accom', 'Accommodation', '#0074b8'),
        item('poi-historic', 'Historic', '#6e4b2a'),
        item('poi-amenity', 'Other amenities', '#5c5c5c'),
      ]},
      { title: 'Halo', items: [
        item('poi-food-h', 'Food halo', '#ffffff'),
        item('poi-shop-h', 'Shops halo', '#ffffff'),
        item('poi-sport-h', 'Sport halo', '#ffffff'),
        item('poi-craft-h', 'Craft halo', '#ffffff'),
        item('poi-tourism-h', 'Tourism halo', '#ffffff'),
        item('poi-accom-h', 'Accommodation halo', '#ffffff'),
        item('poi-historic-h', 'Historic halo', '#ffffff'),
        item('poi-amenity-h', 'Amenities halo', '#ffffff'),
      ]},
    ],
  },
  {
    num: 15,
    title: 'Boundaries',
    desc:
        'Admin boundary lines, national parks, Aboriginal lands and border zones.',
    groups: [
      { title: 'Lines & areas', items: [
        item('admin-outer', 'Admin boundary (outer)', '#8d618b'),
        item('admin-inner', 'Admin boundary (inner)', '#ac46ac'),
        item('national-park', 'National park', '#4d9f4d'),
        item('aboriginal', 'Aboriginal lands', '#b08257'),
        item('border-zone', 'Border zone', '#c9a6c9'),
      ]},
    ],
  },
  {
    num: 16,
    title: 'Access & route overlays',
    desc:
        'Access restrictions, toll, lighting, and road surface and smoothness overlays.',
    groups: [
      { title: 'Access', items: [
        item('acc-private', 'Private', '#efa9a9'),
        item('acc-permit', 'Permit', '#e8bf87'),
        item('acc-destination', 'Destination', '#9fc6ef'),
        item('acc-delivery', 'Delivery', '#b8d08f'),
      ]},
      { title: 'Road info', items: [
        item('toll', 'Toll', '#f0c23b'),
        item('lit', 'Lit', '#ffe066'),
        item('unlit', 'Not lit', '#7d7d7d'),
      ]},
      { title: 'Surface & smoothness', items: [
        item('surf-paved', 'Paved', '#9b9b9b'),
        item('surf-unpaved', 'Unpaved', '#b8875a'),
        item('smooth-good', 'Smooth', '#6ab04c'),
        item('smooth-bad', 'Rough', '#d9534f'),
      ]},
    ],
  },
  {
    num: 17,
    title: 'Navigation & app overlays',
    desc: 'Route line, GPX track, ruler, markers and one-way arrows.',
    groups: [
      { title: 'Overlays', items: [
        item('route', 'Route line', '#4d7cfe'),
        item('gpx', 'GPX track', '#d6336c'),
        item('ruler', 'Ruler', '#333333'),
        item('marker', 'Markers', '#e8483f'),
        item('oneway', 'One-way arrows', '#6b6b6b'),
      ]},
    ],
  },
];
