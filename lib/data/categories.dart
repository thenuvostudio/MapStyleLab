import 'dart:ui';

/// One editable colour of a category.
class ColorItem {
  const ColorItem(this.key, this.label, this.defaultHex, [this.lowZoomHex]);

  final String key;
  final String label;
  final String defaultHex;

  /// Only set for categories that have a Low zoom variant.
  final String? lowZoomHex;
}

class ColorGroup {
  const ColorGroup(this.title, this.items);
  final String title;
  final List<ColorItem> items;
}

class StyleCategory {
  const StyleCategory({
    required this.num,
    required this.title,
    required this.desc,
    required this.groups,
    this.modes,
  });

  final int num;
  final String title;
  final String desc;
  final List<ColorGroup> groups;

  /// Variant names (e.g. Standard / Low zoom); null when there is one variant.
  final List<String>? modes;

  bool get hasVariants => modes != null;
  Iterable<ColorItem> get items => groups.expand((g) => g.items);
  int get colorCount => groups.fold(0, (n, g) => n + g.items.length);
}

final RegExp _hex6 = RegExp(r'^#[0-9a-fA-F]{6}$');

/// Parses `#rrggbb` (the `#` is optional). Returns null when invalid.
Color? parseHexColor(String input) {
  var v = input.trim();
  if (v.isEmpty) return null;
  if (!v.startsWith('#')) v = '#$v';
  if (!_hex6.hasMatch(v)) return null;
  return Color(0xFF000000 | int.parse(v.substring(1), radix: 16));
}

/// Formats a colour as lowercase `#rrggbb` (alpha is dropped).
String colorToHex(Color c) =>
    '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';

/// The 17 categories from section 7 of the spec.
const List<StyleCategory> categories = [
  StyleCategory(
    num: 1,
    title: 'Land & background',
    desc: 'Land background, residential and rural residential areas.',
    groups: [
      ColorGroup('Areas', [
        ColorItem('land', 'Land background', '#f2efe9'),
        ColorItem('residential', 'Residential', '#e0dfdf'),
        ColorItem('rural', 'Rural residential', '#e9e4d8'),
      ]),
    ],
  ),
  StyleCategory(
    num: 2,
    title: 'Water',
    desc: 'Water fill, water labels and their halo, pier.',
    groups: [
      ColorGroup('Fill', [
        ColorItem('water', 'Water', '#aad3df'),
        ColorItem('pier', 'Pier', '#f2efe9'),
      ]),
      ColorGroup('Labels', [
        ColorItem('water-label', 'Water label', '#4d80b3'),
        ColorItem('water-halo', 'Label halo', '#ffffff'),
      ]),
    ],
  ),
  StyleCategory(
    num: 3,
    title: 'Nature & green areas',
    desc:
        'Woods, parks, grass and farmland, cemeteries, orchards, sand and similar areas.',
    groups: [
      ColorGroup('Woods & parks', [
        ColorItem('wood', 'Forest / wood', '#add19e'),
        ColorItem('park', 'Park', '#c8facc'),
        ColorItem('park-outline', 'Park outline', '#8fbf93'),
        ColorItem('reserve', 'Nature reserve', '#7aa56f'),
        ColorItem('village-green', 'Village green', '#cdebb0'),
      ]),
      ColorGroup('Grass & open land', [
        ColorItem('grass', 'Grass', '#cdebb0'),
        ColorItem('meadow', 'Meadow', '#cfeca8'),
        ColorItem('heath', 'Heath', '#d6d99f'),
        ColorItem('sand', 'Desert / sand', '#f5e9c6'),
      ]),
      ColorGroup('Cultivated', [
        ColorItem('garden', 'Garden', '#cde5b0'),
        ColorItem('farmland', 'Farmland', '#eef0d5'),
        ColorItem('orchard', 'Orchard', '#aedfa3'),
        ColorItem('vineyard', 'Vineyard', '#b7dfa0'),
        ColorItem('cemetery', 'Cemetery', '#aacbaf'),
      ]),
    ],
  ),
  StyleCategory(
    num: 4,
    title: 'Buildings',
    desc:
        'General building and outline, plus colours for specific building types.',
    groups: [
      ColorGroup('General', [
        ColorItem('building', 'Building', '#d9d0c9'),
        ColorItem('building-outline', 'Building outline', '#b8a99c'),
      ]),
      ColorGroup('By type', [
        ColorItem('b-industrial', 'Industrial', '#d4c5c9'),
        ColorItem('b-residential', 'Residential', '#e2d6c6'),
        ColorItem('b-commercial', 'Commercial', '#ecc9bd'),
        ColorItem('b-office', 'Office', '#cfcde0'),
        ColorItem('b-education', 'Educational', '#ebdca8'),
        ColorItem('b-hospital', 'Hospital', '#efc4c4'),
        ColorItem('b-church', 'Church', '#c9b49f'),
        ColorItem('b-military', 'Military', '#c3bba6'),
      ]),
    ],
  ),
  StyleCategory(
    num: 5,
    title: 'Land use / zones',
    desc: 'Industrial, commercial, retail, campuses, grounds and other zones.',
    groups: [
      ColorGroup('Business', [
        ColorItem('lu-industrial', 'Industrial', '#ebdbe8'),
        ColorItem('lu-commercial', 'Commercial', '#f2dad9'),
        ColorItem('lu-retail', 'Retail', '#ffd6d1'),
        ColorItem('lu-garages', 'Garages', '#dfddce'),
        ColorItem('lu-port', 'Port', '#d8d3e8'),
      ]),
      ColorGroup('Public', [
        ColorItem('lu-education', 'Education campus', '#fff1ba'),
        ColorItem('lu-hospital', 'Hospital grounds', '#f6e3dc'),
        ColorItem('lu-military', 'Military', '#f3d6c6'),
      ]),
      ColorGroup('Other', [
        ColorItem('lu-construction', 'Construction', '#c7c7b4'),
        ColorItem('lu-railway', 'Railway', '#e3d8e2'),
        ColorItem('lu-allotments', 'Allotments', '#c9e1bf'),
        ColorItem('lu-landfill', 'Landfill', '#b6b592'),
      ]),
    ],
  ),
  StyleCategory(
    num: 6,
    title: 'Leisure & sports',
    desc:
        'Sports centres, pitches, stadiums, playgrounds, golf, theme parks, resorts, tracks.',
    groups: [
      ColorGroup('Areas', [
        ColorItem('stadium', 'Stadium', '#c8ecd0'),
        ColorItem('track', 'Track', '#74dcba'),
        ColorItem('pitch', 'Pitch', '#aae0cb'),
        ColorItem('sports-centre', 'Sports centre', '#dffce2'),
        ColorItem('playground', 'Playground', '#d4f5d8'),
        ColorItem('golf', 'Golf course', '#b5e3b5'),
        ColorItem('theme-park', 'Theme park', '#f0d5e0'),
        ColorItem('resort', 'Resort', '#c9ead9'),
      ]),
    ],
  ),
  StyleCategory(
    num: 7,
    title: 'Transport areas',
    desc: 'Parking of each kind, aerodromes, aprons, taxiways and terminals.',
    groups: [
      ColorGroup('Parking', [
        ColorItem('parking', 'Public parking', '#eeeeee'),
        ColorItem('parking-private', 'Private parking', '#e8e1d6'),
        ColorItem('parking-customers', 'Customer parking', '#e3e8ef'),
        ColorItem('parking-bicycle', 'Bicycle parking', '#e2eee0'),
      ]),
      ColorGroup('Aviation', [
        ColorItem('aerodrome', 'Aerodrome', '#e9e7e2'),
        ColorItem('apron', 'Apron', '#dadae0'),
        ColorItem('taxiway', 'Taxiway', '#bbbbcc'),
        ColorItem('terminal', 'Terminal', '#c8c2d6'),
      ]),
    ],
  ),
  StyleCategory(
    num: 8,
    title: 'Roads (fill)',
    desc: 'Fill colour for each road class, with separate low-zoom versions.',
    modes: ['Standard', 'Low zoom'],
    groups: [
      ColorGroup('Major roads', [
        ColorItem('motorway', 'Motorway', '#e892a2', '#e66e89'),
        ColorItem('trunk', 'Trunk / highway', '#f9b29c', '#f6936f'),
        ColorItem('primary', 'Primary', '#fcd6a4', '#f4c37d'),
        ColorItem('secondary', 'Secondary', '#f7fabf', '#e9ef8f'),
        ColorItem('tertiary', 'Tertiary', '#ffffff', '#e6e0d4'),
      ]),
      ColorGroup('Minor roads', [
        ColorItem('residential', 'Residential', '#ffffff', '#ddd6c8'),
        ColorItem('service', 'Service', '#ffffff', '#ddd6c8'),
        ColorItem('driveway', 'Driveway', '#ffffff', '#e6e0d4'),
        ColorItem('pedestrian', 'Pedestrian', '#dddde8', '#c9c9d9'),
        ColorItem('busway', 'Busway', '#6699ff', '#4d80f0'),
      ]),
      ColorGroup('Planned', [
        ColorItem('construction', 'Construction road', '#ffffff', '#e6e0d4'),
        ColorItem('proposed', 'Proposed road', '#f0e0c8', '#e6d2b4'),
      ]),
    ],
  ),
  StyleCategory(
    num: 9,
    title: 'Road outlines (casing)',
    desc: 'The outline colour drawn around each road class.',
    groups: [
      ColorGroup('Casing', [
        ColorItem('c-motorway', 'Motorway', '#dc2a67'),
        ColorItem('c-trunk', 'Trunk / highway', '#c84e2f'),
        ColorItem('c-primary', 'Primary', '#a06b00'),
        ColorItem('c-secondary', 'Secondary', '#707d05'),
        ColorItem('c-tertiary', 'Tertiary', '#8f8f8f'),
        ColorItem('c-residential', 'Residential', '#bbbbbb'),
        ColorItem('c-service', 'Service', '#bbbbbb'),
        ColorItem('c-pedestrian', 'Pedestrian', '#999999'),
      ]),
    ],
  ),
  StyleCategory(
    num: 10,
    title: 'Paths & trails',
    desc:
        'Footways, paths, cycleways, bridleways, tracks, steps and hiking difficulty (SAC scale).',
    groups: [
      ColorGroup('Paths', [
        ColorItem('footway', 'Footway', '#fa8072'),
        ColorItem('path', 'Path', '#e0705a'),
        ColorItem('cycleway', 'Cycleway', '#2b4cff'),
        ColorItem('bridleway', 'Bridleway', '#2e8b3a'),
        ColorItem('track', 'Track', '#996600'),
        ColorItem('steps', 'Steps', '#e8604c'),
      ]),
      ColorGroup('Hiking difficulty (SAC)', [
        ColorItem('sac-1', 'T1 – Hiking', '#e6c229'),
        ColorItem('sac-2', 'T2–T3 – Mountain hiking', '#f17105'),
        ColorItem('sac-3', 'T4+ – Alpine', '#d11149'),
      ]),
    ],
  ),
  StyleCategory(
    num: 11,
    title: 'Railways & transit',
    desc:
        'Rail, subway lines (default plus 13 named line colours) and ferry routes.',
    groups: [
      ColorGroup('Rail & ferry', [
        ColorItem('rail', 'Rail', '#707070'),
        ColorItem('subway', 'Subway (default)', '#999999'),
        ColorItem('ferry', 'Ferry route', '#5a7fd6'),
      ]),
      ColorGroup('Named subway lines', [
        ColorItem('line-1', 'Line 1', '#e32017'),
        ColorItem('line-2', 'Line 2', '#ffd300'),
        ColorItem('line-3', 'Line 3', '#00782a'),
        ColorItem('line-4', 'Line 4', '#f3a9bb'),
        ColorItem('line-5', 'Line 5', '#a0a5a9'),
        ColorItem('line-6', 'Line 6', '#9b0056'),
        ColorItem('line-7', 'Line 7', '#3a3a3a'),
        ColorItem('line-8', 'Line 8', '#003688'),
        ColorItem('line-9', 'Line 9', '#0098d4'),
        ColorItem('line-10', 'Line 10', '#95cdba'),
        ColorItem('line-11', 'Line 11', '#00a4a7'),
        ColorItem('line-12', 'Line 12', '#ee7c0e'),
        ColorItem('line-13', 'Line 13', '#94b817'),
      ]),
    ],
  ),
  StyleCategory(
    num: 12,
    title: 'Road labels',
    desc: 'Text colours for each road class, plus label halos.',
    groups: [
      ColorGroup('Text', [
        ColorItem('rl-motorway', 'Motorway', '#7a1f33'),
        ColorItem('rl-trunk', 'Trunk / highway', '#7a3a24'),
        ColorItem('rl-primary', 'Primary', '#5c3d00'),
        ColorItem('rl-secondary', 'Secondary', '#3f4500'),
        ColorItem('rl-tertiary', 'Tertiary', '#333333'),
        ColorItem('rl-residential', 'Residential', '#555555'),
      ]),
      ColorGroup('Halo', [
        ColorItem('rl-halo', 'Label halo', '#ffffff'),
      ]),
    ],
  ),
  StyleCategory(
    num: 13,
    title: 'Place & area labels',
    desc:
        'Country, state, city, suburb, building, park, wood, forest, water, glacier and land use labels.',
    groups: [
      ColorGroup('Places', [
        ColorItem('pl-country', 'Country', '#9e4a9e'),
        ColorItem('pl-state', 'State', '#a776a7'),
        ColorItem('pl-city', 'City / village', '#222222'),
        ColorItem('pl-suburb', 'Suburb', '#555555'),
      ]),
      ColorGroup('Areas', [
        ColorItem('pl-building', 'Building', '#665a50'),
        ColorItem('pl-park', 'Park', '#2e7d32'),
        ColorItem('pl-wood', 'Wood', '#3d6b35'),
        ColorItem('pl-forest', 'Forest', '#2f5a2a'),
        ColorItem('pl-water', 'Water', '#4d80b3'),
        ColorItem('pl-glacier', 'Glacier', '#5d8fb5'),
        ColorItem('pl-landuse', 'Land use', '#7a6a58'),
      ]),
    ],
  ),
  StyleCategory(
    num: 14,
    title: 'POI labels',
    desc:
        'Labels for food, shops, sport, craft, tourism, accommodation, historic and other amenities, each with a halo.',
    groups: [
      ColorGroup('Text', [
        ColorItem('poi-food', 'Food', '#c77400'),
        ColorItem('poi-shop', 'Shops', '#ac39ac'),
        ColorItem('poi-sport', 'Sport', '#0d7f73'),
        ColorItem('poi-craft', 'Craft', '#8c5d2e'),
        ColorItem('poi-tourism', 'Tourism attraction', '#734a08'),
        ColorItem('poi-accom', 'Accommodation', '#0074b8'),
        ColorItem('poi-historic', 'Historic', '#6e4b2a'),
        ColorItem('poi-amenity', 'Other amenities', '#5c5c5c'),
      ]),
      ColorGroup('Halo', [
        ColorItem('poi-food-h', 'Food halo', '#ffffff'),
        ColorItem('poi-shop-h', 'Shops halo', '#ffffff'),
        ColorItem('poi-sport-h', 'Sport halo', '#ffffff'),
        ColorItem('poi-craft-h', 'Craft halo', '#ffffff'),
        ColorItem('poi-tourism-h', 'Tourism halo', '#ffffff'),
        ColorItem('poi-accom-h', 'Accommodation halo', '#ffffff'),
        ColorItem('poi-historic-h', 'Historic halo', '#ffffff'),
        ColorItem('poi-amenity-h', 'Amenities halo', '#ffffff'),
      ]),
    ],
  ),
  StyleCategory(
    num: 15,
    title: 'Boundaries',
    desc:
        'Admin boundary lines, national parks, Aboriginal lands and border zones.',
    groups: [
      ColorGroup('Lines & areas', [
        ColorItem('admin-outer', 'Admin boundary (outer)', '#8d618b'),
        ColorItem('admin-inner', 'Admin boundary (inner)', '#ac46ac'),
        ColorItem('national-park', 'National park', '#4d9f4d'),
        ColorItem('aboriginal', 'Aboriginal lands', '#b08257'),
        ColorItem('border-zone', 'Border zone', '#c9a6c9'),
      ]),
    ],
  ),
  StyleCategory(
    num: 16,
    title: 'Access & route overlays',
    desc:
        'Access restrictions, toll, lighting, and road surface and smoothness overlays.',
    groups: [
      ColorGroup('Access', [
        ColorItem('acc-private', 'Private', '#efa9a9'),
        ColorItem('acc-permit', 'Permit', '#e8bf87'),
        ColorItem('acc-destination', 'Destination', '#9fc6ef'),
        ColorItem('acc-delivery', 'Delivery', '#b8d08f'),
      ]),
      ColorGroup('Road info', [
        ColorItem('toll', 'Toll', '#f0c23b'),
        ColorItem('lit', 'Lit', '#ffe066'),
        ColorItem('unlit', 'Not lit', '#7d7d7d'),
      ]),
      ColorGroup('Surface & smoothness', [
        ColorItem('surf-paved', 'Paved', '#9b9b9b'),
        ColorItem('surf-unpaved', 'Unpaved', '#b8875a'),
        ColorItem('smooth-good', 'Smooth', '#6ab04c'),
        ColorItem('smooth-bad', 'Rough', '#d9534f'),
      ]),
    ],
  ),
  StyleCategory(
    num: 17,
    title: 'Navigation & app overlays',
    desc: 'Route line, GPX track, ruler, markers and one-way arrows.',
    groups: [
      ColorGroup('Overlays', [
        ColorItem('route', 'Route line', '#4d7cfe'),
        ColorItem('gpx', 'GPX track', '#d6336c'),
        ColorItem('ruler', 'Ruler', '#333333'),
        ColorItem('marker', 'Markers', '#e8483f'),
        ColorItem('oneway', 'One-way arrows', '#6b6b6b'),
      ]),
    ],
  ),
];
