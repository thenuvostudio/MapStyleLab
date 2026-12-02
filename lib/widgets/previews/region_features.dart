import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'map_draw.dart';
import 'map_pins.dart';

/// The land around the sample town, so zooming out on the overview map
/// shows more map instead of empty land: suburbs next to the town,
/// countryside with fields, woods, lakes and villages further out, and the
/// town's motorway, main roads, river, railway and boundary carried on to
/// the edge.
///
/// It is generated from a fixed seed (the same every time) and styled with
/// the same colour keys as the town (`<category>.<key>`), so colour edits
/// show here too. Each 300 x 300 block is one feature with bounds, so the
/// painter skips the blocks that are off screen.

/// How far the map goes, in map units (the town is 400 x 560 at 0, 0).
const Rect regionBounds = Rect.fromLTRB(-4000, -4000, 4400, 4600);

/// The drawn town and the strips beside it; nothing is generated here.
const Rect _town = Rect.fromLTRB(-400, 0, 800, 600);

/// Where the town's own horizontal / vertical lines stop.
const double _townWest = -400, _townEast = 800;
const double _townNorth = -400, _townSouth = 1200;

const double _block = 300;

String _c(int n, String key) => '$n.$key';

/// Deterministic noise in [0, 1) for a block and a salt.
double _rand(int x, int y, int salt) {
  var h = x * 374761393 + y * 668265263 + salt * 2147483647;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return (h & 0x7fffffff) / 0x80000000;
}

class Region {
  Region._(this.under, this.over, this.pins);

  /// Cafés, shops, parking… in the suburbs, pubs and shops in the
  /// villages, viewpoints and castles in the countryside.
  final List<MapPin> pins;

  /// Areas, water, buildings and roads: drawn under the town's features.
  final List<Feature> under;

  /// Village and district names: drawn above everything.
  final List<Feature> over;
}

final Region region = _build();

Region _build() {
  final blocks = <Feature>[];
  final labels = <Feature>[];
  final pins = <MapPin>[];
  var nameIndex = 0;
  String nextName() => _names[nameIndex++ % _names.length];

  final bx0 = (regionBounds.left / _block).floor();
  final bx1 = (regionBounds.right / _block).ceil();
  final by0 = (regionBounds.top / _block).floor();
  final by1 = (regionBounds.bottom / _block).ceil();

  for (var bx = bx0; bx < bx1; bx++) {
    for (var by = by0; by < by1; by++) {
      final r = Rect.fromLTWH(bx * _block, by * _block, _block, _block);
      if (r.overlaps(_town)) continue;
      final d = _distance(r.center, _town);
      if (d < 950) {
        blocks.add(_suburb(bx, by, r));
        _addPins(pins, bx, by, r, _suburbPins, 2 + (_rand(bx, by, 70) * 2).floor());
        if (_rand(bx, by, 9) < 0.06) {
          labels.add(_placeLabel(r.center, nextName(), village: false));
        }
      } else {
        final village = _rand(bx, by, 7) < 0.075;
        blocks.add(_country(bx, by, r, village));
        if (village) {
          labels.add(_placeLabel(r.center, nextName()));
          _addPins(pins, bx, by, Rect.fromCenter(center: r.center, width: 150, height: 130),
              _villagePins, 3);
        } else if (_rand(bx, by, 71) < 0.12) {
          _addPins(pins, bx, by, r.deflate(60), _countryPins, 1);
        }
      }
    }
  }

  return Region._([
    ...blocks,
    ..._river(),
    ..._lanes(),
    ..._majorLines(),
  ], [
    ...labels,
    // the town's own name is drawn in map units; far out it would vanish
    screenLabel(const Offset(300, 120), 'Riverton', _c(13, 'pl-city'),
        px: 15, weight: FontWeight.w800, maxLevel: 13),
  ], pins);
}

/// Adds [n] pins of types picked from [pool] at spots inside [r].
void _addPins(List<MapPin> out, int bx, int by, Rect r,
    List<(String, List<String>)> pool, int n) {
  for (var i = 0; i < n; i++) {
    final (type, names) =
        pool[(_rand(bx, by, 80 + i) * pool.length).floor() % pool.length];
    final name = names[(_rand(bx, by, 90 + i) * names.length).floor() % names.length];
    final at = Offset(r.left + r.width * (0.15 + 0.7 * _rand(bx, by, 100 + i)),
        r.top + r.height * (0.15 + 0.7 * _rand(bx, by, 110 + i)));
    out.add(MapPin(type, at, name));
  }
}

const List<(String, List<String>)> _suburbPins = [
  ('amenity=cafe', ['Bean There', 'Café Rosa', 'The Daily Grind', 'Little Cup']),
  ('amenity=restaurant', ['Olive Tree', 'Bistro 21', 'The Oak', 'Spice House']),
  ('amenity=fast_food', ['Burger Bar', 'Pizza Go', 'Chip Shop']),
  ('amenity=pub', ['The Crown', 'Red Lion', 'The Plough', 'Kings Arms']),
  ('amenity=bar', ['Cellar Bar', 'Night Owl']),
  ('amenity=ice_cream', ['Scoops', 'Gelato']),
  ('shop=convenience', ['Corner Shop', 'Quick Stop']),
  ('shop=bakery', ['Daily Bread', 'Crust']),
  ('shop=butcher', ['Butcher']),
  ('shop=greengrocer', ['Greengrocer']),
  ('shop=supermarket', ['FreshMart', 'ValueMart']),
  ('amenity=pharmacy', ['Pharmacy']),
  ('amenity=bank', ['Bank']),
  ('amenity=post_office', ['Post Office']),
  ('amenity=library', ['Library']),
  ('amenity=parking', ['Car park']),
  ('amenity=bicycle_parking', ['Bike park']),
  ('amenity=charging_station', ['EV charging']),
  ('amenity=toilets', ['Toilets']),
  ('amenity=drinking_water', ['Water']),
  ('highway=traffic_signals', ['Lights']),
  ('highway=crossing', ['Crossing']),
  ('tourism=hotel', ['Park Hotel', 'The Lodge']),
  ('amenity=fountain', ['Fountain']),
];

const List<(String, List<String>)> _villagePins = [
  ('amenity=pub', ['The Plough', 'The Swan', 'Fox & Hounds', 'The Bell']),
  ('shop=convenience', ['Village Shop']),
  ('historic=memorial', ['War memorial']),
  ('amenity=toilets', ['Toilets']),
  ('amenity=parking', ['Car park']),
  ('historic=monument', ['Old cross']),
];

const List<(String, List<String>)> _countryPins = [
  ('tourism=viewpoint', ['Viewpoint']),
  ('tourism=camp_site', ['Camp site']),
  ('historic=castle', ['Castle ruins']),
  ('tourism=museum', ['Farm museum']),
  ('amenity=parking', ['Car park']),
];

double _distance(Offset p, Rect r) {
  final dx = math.max(math.max(r.left - p.dx, 0.0), p.dx - r.right);
  final dy = math.max(math.max(r.top - p.dy, 0.0), p.dy - r.bottom);
  return math.sqrt(dx * dx + dy * dy);
}

/// Draws several filled / stroked paths as one feature with bounds.
class _Layer {
  const _Layer(this.path,
      {this.fill, this.stroke, this.width = 1, this.minPx = 0, this.minLevel = 0});
  final Path path;
  final String? fill, stroke;
  final double width;

  /// Minimum on-screen width of the stroke.
  final double minPx;

  /// Not drawn below this zoom level (small streets, buildings).
  final int minLevel;
}

Feature _blockFeature(Rect bounds, List<_Layer> layers) {
  final keys = {
    for (final l in layers) ...[
      if (l.fill != null) l.fill!.split('.').last,
      if (l.stroke != null) l.stroke!.split('.').last,
    ]
  };
  return Feature(keys, (canvas, ctx) {
    for (final l in layers) {
      if (ctx.level < l.minLevel) continue;
      if (l.fill != null) {
        canvas.drawPath(l.path, Paint()..color = ctx.c(l.fill!));
      }
      if (l.stroke != null) {
        canvas.drawPath(
            l.path,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = math.max(l.width, l.minPx * ctx.unitsPerPx)
              ..strokeCap = StrokeCap.round
              ..strokeJoin = StrokeJoin.round
              ..color = ctx.c(l.stroke!));
      }
    }
  }, bounds: bounds.inflate(12));
}

// ------------------------------------------------------------------ suburb

Feature _suburb(int bx, int by, Rect r) {
  double j(int salt) => (_rand(bx, by, salt) - 0.5) * 40;
  // two streets each way split the block into 3 x 3 plots
  final xs = [r.left, r.left + 100 + j(1), r.left + 200 + j(2), r.right];
  final ys = [r.top, r.top + 100 + j(3), r.top + 200 + j(4), r.bottom];

  final streets = Path();
  for (final x in xs.sublist(0, 3)) {
    streets.moveTo(x, r.top);
    streets.lineTo(x, r.bottom);
  }
  for (final y in ys.sublist(0, 3)) {
    streets.moveTo(r.left, y);
    streets.lineTo(r.right, y);
  }

  final buildings = Path();
  final parks = Path();
  final pitches = Path();
  final school = Path();
  final schoolArea = Path();
  for (var i = 0; i < 3; i++) {
    for (var k = 0; k < 3; k++) {
      final plot = Rect.fromLTRB(xs[i] + 6, ys[k] + 6, xs[i + 1] - 6, ys[k + 1] - 6);
      final roll = _rand(bx * 3 + i, by * 3 + k, 11);
      if (roll < 0.10) {
        parks.addRRect(RRect.fromRectAndRadius(plot, const Radius.circular(3)));
        if (roll < 0.04) {
          pitches.addRect(Rect.fromCenter(
              center: plot.center,
              width: plot.width * 0.5,
              height: plot.height * 0.4));
        }
        continue;
      }
      if (roll > 0.965) {
        schoolArea.addRect(plot);
        school.addRect(Rect.fromCenter(
            center: plot.center,
            width: plot.width * 0.6,
            height: plot.height * 0.4));
        continue;
      }
      // a row of houses along the top and bottom of the plot
      final n = math.max(2, (plot.width / 22).floor());
      final w = plot.width / n;
      for (var h = 0; h < n; h++) {
        final x = plot.left + h * w + 2;
        buildings.addRect(Rect.fromLTWH(x, plot.top + 2, w - 5, 12));
        if (plot.height > 40) {
          buildings.addRect(Rect.fromLTWH(x, plot.bottom - 14, w - 5, 12));
        }
      }
    }
  }

  return _blockFeature(r, [
    _Layer(Path()..addRect(r), fill: _c(1, 'residential')),
    _Layer(parks, fill: _c(3, 'park')),
    _Layer(pitches, fill: _c(6, 'pitch')),
    _Layer(schoolArea, fill: _c(5, 'lu-education')),
    _Layer(school, fill: _c(4, 'b-education')),
    _Layer(buildings, fill: _c(4, 'building'), minLevel: 13),
    _Layer(buildings,
        stroke: _c(4, 'building-outline'), width: 0.8, minLevel: 14),
    _Layer(streets,
        stroke: _c(9, 'c-residential'), width: 6.5, minPx: 2.1, minLevel: 12),
    _Layer(streets,
        stroke: _c(8, 'residential'), width: 3.5, minPx: 1.1, minLevel: 12),
  ]);
}

// ------------------------------------------------------------- countryside

const _covers = [
  (0.42, 'farmland'),
  (0.60, 'meadow'),
  (0.80, 'wood'),
  (0.87, 'grass'),
  (0.93, 'heath'),
  (1.00, 'orchard'),
];

String _cover(double v) => _covers.firstWhere((c) => v < c.$1).$2;

Feature _country(int bx, int by, Rect r, bool village) {
  final layers = <_Layer>[];
  // two or three fields split by a slanted line
  final split = r.left + _block * (0.35 + 0.3 * _rand(bx, by, 1));
  final tilt = (_rand(bx, by, 2) - 0.5) * 80;
  final west = Path()
    ..moveTo(r.left, r.top)
    ..lineTo(split + tilt, r.top)
    ..lineTo(split - tilt, r.bottom)
    ..lineTo(r.left, r.bottom)
    ..close();
  final east = Path()
    ..moveTo(split + tilt, r.top)
    ..lineTo(r.right, r.top)
    ..lineTo(r.right, r.bottom)
    ..lineTo(split - tilt, r.bottom)
    ..close();
  layers.add(_Layer(west, fill: _c(3, _cover(_rand(bx, by, 3)))));
  layers.add(_Layer(east, fill: _c(3, _cover(_rand(bx, by, 4)))));
  if (_rand(bx, by, 5) < 0.3) {
    final cut = r.top + _block * (0.3 + 0.4 * _rand(bx, by, 6));
    layers.add(_Layer(
        Path()..addRect(Rect.fromLTRB(split + tilt * 0.5, cut, r.right, r.bottom)),
        fill: _c(3, _cover(_rand(bx, by, 8)))));
  }
  // hedges between the fields
  layers.add(_Layer(
      Path()
        ..moveTo(split + tilt, r.top)
        ..lineTo(split - tilt, r.bottom),
      stroke: _c(3, 'park-outline'),
      width: 1.2));

  if (!village && _rand(bx, by, 12) < 0.07) {
    final c = r.center.translate(
        (_rand(bx, by, 13) - 0.5) * 80, (_rand(bx, by, 14) - 0.5) * 80);
    layers.add(_Layer(
        Path()
          ..addOval(Rect.fromCenter(
              center: c,
              width: 110 + 80 * _rand(bx, by, 15),
              height: 70 + 50 * _rand(bx, by, 16))),
        fill: _c(2, 'water')));
  }

  if (village) {
    final c = r.center;
    final area = Rect.fromCenter(center: c, width: 170, height: 150);
    final houses = Path();
    for (var i = 0; i < 14; i++) {
      final a = i / 14 * 2 * math.pi + _rand(bx, by, 20 + i);
      final d = 22 + 48 * _rand(bx, by, 40 + i);
      houses.addRect(Rect.fromCenter(
          center: c.translate(math.cos(a) * d, math.sin(a) * d * 0.85),
          width: 12,
          height: 10));
    }
    final street = Path()
      ..moveTo(area.left, c.dy)
      ..lineTo(area.right, c.dy)
      ..moveTo(c.dx, area.top)
      ..lineTo(c.dx, area.bottom);
    layers.addAll([
      _Layer(Path()..addRRect(RRect.fromRectAndRadius(area, const Radius.circular(30))),
          fill: _c(1, 'residential')),
      _Layer(
          Path()
            ..addOval(Rect.fromCenter(
                center: c.translate(18, -18), width: 34, height: 24)),
          fill: _c(3, 'village-green')),
      _Layer(houses, fill: _c(4, 'building'), minLevel: 13),
      _Layer(houses,
          stroke: _c(4, 'building-outline'), width: 0.8, minLevel: 14),
      _Layer(street, stroke: _c(9, 'c-residential'), width: 6.5, minPx: 2.1),
      _Layer(street, stroke: _c(8, 'residential'), width: 3.5, minPx: 1.1),
    ]);
  }
  return _blockFeature(r, layers);
}

Feature _placeLabel(Offset at, String name, {bool village = true}) =>
    village
        ? screenLabel(at.translate(0, -24), name, _c(13, 'pl-city'), px: 12.5)
        : screenLabel(at, name.toUpperCase(), _c(13, 'pl-suburb'),
            px: 10, weight: FontWeight.w500, spacing: 2, minLevel: 12);

// ------------------------------------------------------- lines to the edge

/// A wavy line from [start] to [end], for roads and rivers.
String _wavy(Offset start, Offset end, int seed, {double amp = 60}) {
  final buf = StringBuffer('M${start.dx} ${start.dy}');
  const steps = 8;
  var prev = start;
  for (var i = 1; i <= steps; i++) {
    final t = i / steps;
    final p = Offset.lerp(start, end, t)!;
    // keep the end exact; wiggle across the direction of travel
    final dir = end - start;
    final n = Offset(-dir.dy, dir.dx) / dir.distance;
    final w = i == steps ? 0.0 : (_rand(seed, i, 31) - 0.5) * 2 * amp;
    final q = p + n * w;
    final mid = Offset.lerp(prev, q, 0.5)!;
    buf.write(' Q${prev.dx} ${prev.dy} ${mid.dx} ${mid.dy}');
    prev = q;
  }
  buf.write(' L${end.dx} ${end.dy}');
  return buf.toString();
}

List<Feature> _road(String cls, String d, double w) => [
      shape(const {}, d,
          stroke: _c(9, 'c-$cls'),
          strokeWidth: w + 3,
          round: true,
          minPx: (roadMinPx[cls] ?? 1) + 1.2),
      shape(const {}, d,
          stroke: _c(8, cls), strokeWidth: w, round: true, minPx: roadMinPx[cls] ?? 1),
    ];

List<Feature> _horizontal(String cls, double yWest, double yEast, double w,
        int seed) =>
    [
      ..._road(
          cls,
          _wavy(Offset(_townEast, yEast), Offset(regionBounds.right, yEast + 120),
              seed),
          w),
      ..._road(
          cls,
          _wavy(Offset(_townWest, yWest), Offset(regionBounds.left, yWest - 90),
              seed + 1),
          w),
    ];

List<Feature> _majorLines() {
  final rail = [
    'M371 $_townNorth L371 ${regionBounds.top}',
    'M371 $_townSouth L371 ${regionBounds.bottom}',
  ];
  return [
    ..._horizontal('tertiary', 364, 352, 5, 10),
    ..._horizontal('secondary', 152, 162, 6, 20),
    ..._horizontal('trunk', 476, 474, 8, 30),
    ..._horizontal('motorway', 38, 46, 9, 40),
    ..._road('primary',
        _wavy(const Offset(194, _townNorth), Offset(260, regionBounds.top), 50), 7),
    ..._road('primary',
        _wavy(const Offset(200, _townSouth), Offset(120, regionBounds.bottom), 51),
        7),
    for (final d in rail) ...[
      shape(const {}, d, stroke: _c(11, 'rail'), strokeWidth: 4, minPx: 2),
      shape(const {}, d,
          stroke: white, strokeWidth: 2, dash: const [8, 8], minLevel: 13),
    ],
    for (final d in [
      'M$_townWest 548 L${regionBounds.left} 548',
      'M$_townEast 548 L${regionBounds.right} 548',
    ])
      shape(const {}, d,
          stroke: _c(15, 'admin-inner'),
          strokeWidth: 2.5,
          minPx: 1.4,
          dash: const [12, 4, 3, 4]),
  ];
}

/// The river, carried on from where the town's river stops.
List<Feature> _river() {
  Feature reach(Offset from, Offset to, int seed) {
    final centre = svgPath(_wavy(from, to, seed, amp: 120));
    return Feature(const {'water'}, (canvas, ctx) {
      canvas.drawPath(
          centre,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = math.max(34, 4 * ctx.unitsPerPx)
            ..strokeCap = StrokeCap.butt
            ..strokeJoin = StrokeJoin.round
            ..color = ctx.c(_c(2, 'water')));
    });
  }

  return [
    reach(const Offset(_townEast, 269), Offset(regionBounds.right, 520), 60),
    reach(const Offset(_townWest, 265), Offset(regionBounds.left, 80), 61),
  ];
}

/// Country lanes on a loose grid, kept out of the town.
List<Feature> _lanes() {
  final out = <Feature>[];
  var seed = 100;
  for (var x = regionBounds.left + 450; x < regionBounds.right; x += 900) {
    final cls = ((x - regionBounds.left) ~/ 900).isEven ? 'tertiary' : 'residential';
    final w = cls == 'tertiary' ? 5.0 : 3.5;
    if (x > _town.left - 60 && x < _town.right + 60) {
      out.addAll(_road(cls, _wavy(Offset(x, regionBounds.top), Offset(x, -20), seed++), w));
      out.addAll(
          _road(cls, _wavy(Offset(x, 620), Offset(x, regionBounds.bottom), seed++), w));
    } else {
      out.addAll(_road(cls,
          _wavy(Offset(x, regionBounds.top), Offset(x, regionBounds.bottom), seed++), w));
    }
  }
  for (var y = regionBounds.top + 450; y < regionBounds.bottom; y += 900) {
    final cls = ((y - regionBounds.top) ~/ 900).isEven ? 'residential' : 'tertiary';
    final w = cls == 'tertiary' ? 5.0 : 3.5;
    if (y > _town.top - 60 && y < _town.bottom + 60) continue; // town's own roads
    out.addAll(_road(cls,
        _wavy(Offset(regionBounds.left, y), Offset(regionBounds.right, y), seed++), w));
  }
  return out;
}

const _names = [
  'Ashford', 'Brookley', 'Cobham', 'Dunmere', 'Elmstead', 'Fernhill',
  'Goldbrook', 'Hadleigh', 'Kingsmoor', 'Larkfield', 'Netherby', 'Oakhurst',
  'Pennington', 'Redbourne', 'Stonebridge', 'Thornbury', 'Upton', 'Wexcombe',
  'Yardley', 'Alderley', 'Birchwood', 'Coldharbour', 'Deepdale', 'Eastfield',
  'Foxton', 'Greenway', 'Hollins', 'Millbrook', 'Westbury', 'Ravensdale',
];
