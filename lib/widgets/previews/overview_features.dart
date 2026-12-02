import 'package:flutter/widgets.dart';

import 'map_draw.dart';
import 'map_pins.dart';
import 'region_features.dart';

/// The overview map: one sample town combining every category, styled with
/// all categories' colours (standard variant). Colour keys are
/// `<category>.<key>`, e.g. `8.motorway`.
///
/// Drawn in a 400 x 560 area; background, roads and water extend beyond it so
/// panning never shows an edge.
///
/// ASSUMPTION (spec open question 3): the MVP keeps the prototype's drawn
/// sample town instead of a real MapLibre map, which needs a tile provider.
const double overviewWidth = 400;
const double overviewHeight = 560;

/// Everything except the pins: the town, with the generated land around it
/// (see region_features.dart) so zooming out shows more map.
final List<Feature> overviewBaseFeatures = List.unmodifiable(() {
  final town = _build();
  return [
    town.first, // land, under everything
    ...region.under,
    ...town.skip(1),
    ...region.over,
  ];
}());

/// Every pin on the map: the town's, then the generated ones around it.
/// The overview map shows each one only from its type's zoom level.
final List<MapPin> overviewPins = List.unmodifiable([
  MapPin('amenity=cafe', const Offset(242, 222), 'Café Nord'),
  MapPin('shop=supermarket', const Offset(340, 186), 'Market'),
  MapPin('historic=monument', const Offset(96, 318), 'St Mary'),
  MapPin('amenity=library', const Offset(320, 316), 'Library'),
  MapPin('tourism=hotel', const Offset(150, 440), 'Hotel Rex'),
  MapPin('marker', const Offset(60, 470), 'Start'),
  MapPin('marker', const Offset(330, 161), 'Finish'),
  ...region.pins,
]);

/// The whole map with every pin shown.
final List<Feature> overviewFeatures = List.unmodifiable([
  ...overviewBaseFeatures,
  for (final p in overviewPins) ...[p.icon, p.label],
]);

String _c(int n, String key) => '$n.$key';

Feature _box(int n, String key, double x, double y, double w, double h,
        [double rx = 3, String? strokeKey, double strokeWidth = 1]) =>
    shapePath(const {}, rectPath(x, y, w, h, rx),
        fill: _c(n, key), stroke: strokeKey, strokeWidth: strokeWidth);

/// Road: casing (category 9) + fill (category 8).
List<Feature> _road(String cls, String d, double w) => [
      shape(const {}, d,
          stroke: _c(9, 'c-$cls'),
          strokeWidth: w + 3,
          round: true,
          minPx: (roadMinPx[cls] ?? 1) + 1.2),
      shape(const {}, d,
          stroke: _c(8, cls),
          strokeWidth: w,
          round: true,
          minPx: roadMinPx[cls] ?? 1),
    ];

Feature _text(double x, double y, String str, double size, Object fill,
        Object? halo,
        {FontWeight weight = FontWeight.w400,
        bool italic = false,
        double spacing = 0,
        double rotate = 0}) =>
    label(const {}, x, y, str, size, fill,
        halo: halo,
        haloWidth: size / 4.5 < 2.4 ? 2.4 : size / 4.5,
        weight: weight,
        italic: italic,
        spacing: spacing,
        rotate: rotate);

List<Feature> _buildings(List<List<int>> pts, [double w = 16, double h = 12]) =>
    [
      for (final p in pts)
        shapePath(const {}, rectPath(p[0] + 0.0, p[1] + 0.0, w, h, 1),
            fill: _c(4, 'building'),
            stroke: _c(4, 'building-outline'),
            strokeWidth: .8),
    ];

Feature _typed(String key, Path path) => shapePath(const {}, path,
    fill: _c(4, key), stroke: _c(4, 'building-outline'), strokeWidth: .8);

List<Feature> _build() {
  const route = 'M60 470 L60 362 L196 358 L196 158 L330 161';
  return [
    // 1 land & background
    shapePath(const {}, Path()..addRect(regionBounds.inflate(2000)),
        fill: _c(1, 'land')),
    shape(const {}, 'M-400 64 L180 64 L180 142 L-400 142Z',
        fill: _c(1, 'residential')),
    // (south of y 600 the generated suburbs take over)
    shape(const {}, 'M-400 486 L800 486 L800 600 L-400 600Z',
        fill: _c(1, 'rural')),

    // 5 land use
    _box(5, 'lu-industrial', 208, 64, 600, 78, 0),
    _box(5, 'lu-retail', 208, 168, 150, 64, 2),
    _box(5, 'lu-education', 208, 296, 150, 40, 2),
    _box(5, 'lu-hospital', 208, 372, 150, 90, 2),
    _box(5, 'lu-railway', 358, -400, 26, 1600, 0),

    // 3 nature
    _box(3, 'wood', -400, 168, 440, 64, 0),
    _box(3, 'park', 40, 168, 140, 64, 3, _c(3, 'park-outline'), 2),
    _box(3, 'cemetery', -400, 296, 580, 40, 0),
    _box(3, 'farmland', -400, 372, 580, 90, 0),
    _box(3, 'grass', 20, 500, 150, 40, 3),
    for (final p in const [
      [-30, 182], [0, 200], [20, 184], [-10, 218], [24, 214]
    ])
      shapePath(const {}, circlePath(p[0] + 0.0, p[1] + 0.0, 5),
          fill: const Color(0x403C5A32)),
    for (var i = 0; i < 6; i++)
      shape(const {}, 'M${10 + i * 26} 304 v6 M${7 + i * 26} 306 h6',
          stroke: const Color(0x595A6E50), strokeWidth: 1),

    // 6 leisure
    shapePath(const {}, rectPath(96, 178, 74, 44, 20),
        stroke: _c(6, 'track'), strokeWidth: 6),
    _box(6, 'pitch', 110, 188, 46, 24, 1),
    shape(const {}, 'M133 188 v24', stroke: white, strokeWidth: 1),
    _box(6, 'playground', 52, 206, 30, 18, 3),

    // 7 parking
    _box(7, 'parking', 272, 196, 60, 30, 3),
    label(const {}, 302, 215, 'P', 12, const Color(0xFF4A6FA5),
        halo: null, weight: FontWeight.w800),

    // 2 water
    shape(const {},
        'M-400 248 C80 228 250 282 800 252 L800 286 C250 316 80 262 -400 282Z',
        fill: _c(2, 'water')),
    shape(
        const {},
        'M60 455 C80 445 110 450 112 462 C114 476 84 482 66 476 '
        'C52 471 50 461 60 455Z',
        fill: _c(2, 'water')),
    shapePath(const {}, rectPath(300, 268, 6, 22), fill: _c(2, 'pier')),

    // 10 paths
    shape(const {}, 'M40 228 C80 214 120 230 180 218',
        stroke: _c(10, 'footway'), strokeWidth: 2, dash: const [4, 3]),
    shape(const {}, 'M-400 240 C80 220 250 274 800 244',
        stroke: _c(10, 'cycleway'), strokeWidth: 2, dash: const [6, 3]),
    shape(const {}, 'M100 486 L140 540',
        stroke: _c(10, 'track'), strokeWidth: 3, dash: const [9, 4]),

    // 4 buildings
    ..._buildings(const [
      [8, 74], [30, 74], [52, 72], [74, 76], [100, 74], [124, 72], [148, 76], //
      [10, 100], [34, 102], [58, 100], [84, 104], [110, 100], [138, 102], //
      [160, 100], [12, 122], [60, 124], [108, 122], [150, 122]
    ]),
    ..._buildings(const [
      [220, 76], [290, 78]
    ], 54, 40),
    _typed('b-commercial', rectPath(216, 176, 46, 34, 2)),
    _typed('b-church',
        svgPath('M70 304 h10 v8 h8 v8 h-8 v12 h-10 v-12 h-8 v-8 h8Z')),
    _typed('b-education', rectPath(220, 302, 60, 26, 2)),
    _typed('b-hospital', rectPath(226, 384, 70, 46, 2)),
    shape(const {}, 'M261 397 v20 M251 407 h20',
        stroke: const Color(0xFFC0392B), strokeWidth: 4, opacity: .5),
    ..._buildings(const [
      [20, 384], [46, 388], [120, 386], [144, 384], [24, 420], [130, 420]
    ]),

    // 8 + 9 roads
    ..._road(
        'residential',
        'M60 142 L60 168 M60 232 L60 486 M120 142 L120 168 M120 296 L120 486 '
        'M290 142 L290 168',
        3.5),
    ..._road('residential', 'M-400 290 L800 290', 3.5),
    ..._road('service', 'M300 430 L300 462', 2.5),
    ..._road('pedestrian', 'M216 448 L290 448', 4),
    ..._road('tertiary', 'M-400 364 L800 352', 5),
    ..._road('secondary', 'M-400 152 L800 162', 6),
    ..._road('primary',
        'M194 -400 L194 0 C204 150 184 350 200 560 L200 1200', 7),
    ..._road('trunk', 'M-400 476 C100 484 300 458 800 474', 8),
    ..._road('motorway', 'M-400 38 C0 28 200 66 800 46', 9),
    shape(const {}, 'M-400 516 C100 524 300 500 800 512',
        stroke: _c(8, 'proposed'), strokeWidth: 3, dash: const [3, 6]),

    // 16 access
    shape(const {}, 'M300 430 L300 462',
        stroke: _c(16, 'acc-private'), strokeWidth: 2.5, dash: const [2, 3]),

    // 11 rail & transit
    shape(const {}, 'M371 -400 L371 1200',
        stroke: _c(11, 'rail'), strokeWidth: 4, minPx: 2),
    shape(const {}, 'M371 -400 L371 1200',
        stroke: white, strokeWidth: 2, dash: const [8, 8], minLevel: 13),
    shape(const {}, 'M-400 400 L800 400',
        stroke: _c(11, 'line-1'),
        strokeWidth: 2.5,
        dash: const [7, 4],
        opacity: .85),
    shape(const {}, 'M150 -400 L150 1200',
        stroke: _c(11, 'line-8'),
        strokeWidth: 2.5,
        dash: const [7, 4],
        opacity: .85),
    shape(const {}, 'M-60 300 C20 296 30 270 30 250',
        stroke: _c(11, 'ferry'), strokeWidth: 2, dash: const [6, 5]),

    // 15 boundary
    shape(const {}, 'M-400 548 L800 548',
        stroke: _c(15, 'admin-inner'),
        strokeWidth: 2.5,
        dash: const [12, 4, 3, 4]),

    // 17 navigation overlays
    for (final x in const [30, 90, 150, 230, 330])
      shape(const {}, 'M$x 287 l6 3 -6 3Z', fill: _c(17, 'oneway')),
    shape(const {}, route, stroke: white, strokeWidth: 7, roundJoin: true),
    shape(const {}, route,
        stroke: _c(17, 'route'), strokeWidth: 4.5, roundJoin: true),
    // markers: see overviewPinFeatures

    // 12 road labels
    _text(300, 48, 'M4', 11, _c(12, 'rl-motorway'), _c(12, 'rl-halo'),
        weight: FontWeight.w700),
    _text(80, 470, 'A40', 10, _c(12, 'rl-trunk'), _c(12, 'rl-halo'),
        weight: FontWeight.w700),
    _text(205, 520, 'High Street', 9.5, _c(12, 'rl-primary'),
        _c(12, 'rl-halo'),
        weight: FontWeight.w600, rotate: -88),
    _text(300, 154, 'Station Road', 9.5, _c(12, 'rl-secondary'),
        _c(12, 'rl-halo'),
        weight: FontWeight.w600),
    _text(110, 356, 'Mill Lane', 9, _c(12, 'rl-tertiary'), _c(12, 'rl-halo'),
        weight: FontWeight.w600),
    _text(250, 286, 'Elm Close', 8, _c(12, 'rl-residential'),
        _c(12, 'rl-halo'),
        weight: FontWeight.w600),

    // 13 place labels + 2 water labels
    _text(100, 268, 'River Avon', 12, _c(2, 'water-label'),
        _c(2, 'water-halo'),
        italic: true, spacing: 1),
    _text(300, 120, 'RIVERTON', 15, _c(13, 'pl-city'), white,
        weight: FontWeight.w800, spacing: 2),
    _text(90, 92, 'NORTHGATE', 9, _c(13, 'pl-suburb'), white, spacing: 2),
    _text(70, 200, 'Victoria Park', 8.5, _c(13, 'pl-park'), white,
        italic: true),
    _text(22, 196, 'Oak Wood', 8.5, _c(13, 'pl-wood'), white, italic: true),
    _text(282, 318, 'St Mary School', 7.5, _c(13, 'pl-building'), white),

    // 14 POIs: see overviewPinFeatures
  ];
}
