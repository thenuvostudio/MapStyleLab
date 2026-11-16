import 'package:flutter/widgets.dart';

import 'map_draw.dart';

/// The small map drawing of each category, in a 300 x 300 box that is always
/// fully visible. Backgrounds and roads extend beyond it so wide or tall map
/// areas still look filled. Every colour key has at least one feature.
final Map<int, List<Feature>> _cache = {};

List<Feature> previewFeatures(int num) =>
    _cache.putIfAbsent(num, () => List.unmodifiable(_build(num)));

const _land = Color(0xFFF2EFE9);

Feature _bg([Color fill = _land]) =>
    shapePath(const {}, rectPath(-300, -300, 900, 900), fill: fill);

Feature _bgK(String key) =>
    shapePath({key}, rectPath(-300, -300, 900, 900), fill: key);

/// Road with a fixed casing and a configurable fill.
List<Feature> _road(String key, String d, double w,
        {List<double>? dash, Color casing = const Color(0xFFB9AD9D)}) =>
    [
      shape({key}, d,
          stroke: casing,
          strokeWidth: w,
          scaleWidth: true,
          extraWidth: 2,
          dash: dash,
          round: true),
      shape({key}, d,
          stroke: key, strokeWidth: w, scaleWidth: true, dash: dash, round: true),
    ];

/// Grid of land-cover blocks.
List<Feature> _mosaic(List<String> cells, int cols, int rows,
    {Color bg = white, Map<String, String> outlines = const {}}) {
  final w = 300 / cols, h = 300 / rows;
  const gap = 6.0;
  return [
    _bg(bg),
    for (var i = 0; i < cells.length; i++)
      shapePath(
        {cells[i], if (outlines[cells[i]] != null) outlines[cells[i]]!},
        rectPath((i % cols) * w + gap / 2, (i ~/ cols) * h + gap / 2, w - gap,
            h - gap, 6),
        fill: cells[i],
        stroke: outlines[cells[i]],
        strokeWidth: 4,
      ),
  ];
}

List<Feature> _build(int num) {
  switch (num) {
    case 1:
      return [
        _bgK('land'),
        shape({'residential'}, 'M10 20 L170 14 L182 150 L18 162Z',
            fill: 'residential'),
        shape({'rural'}, 'M150 190 L292 176 L296 290 L140 296Z', fill: 'rural'),
        for (final p in const [
          [30, 40], [70, 36], [110, 34], [34, 92], [78, 96], [122, 90], //
          [40, 130], [96, 128]
        ])
          shapePath(const {}, rectPath(p[0] + 0.0, p[1] + 0.0, 26, 20, 2),
              fill: const Color(0xFFD6CDC4)),
        for (final p in const [
          [180, 210], [250, 204], [204, 256]
        ])
          shapePath(const {}, rectPath(p[0] + 0.0, p[1] + 0.0, 22, 18, 2),
              fill: const Color(0xFFD6CDC4)),
        ...fixedRoad('M-300 176 L0 176 C100 172 200 168 300 162 L600 160', 6),
        ...fixedRoad('M200 -300 L200 0 C206 60 210 110 214 176', 4),
      ];

    case 2:
      return [
        _bg(),
        shape(
            {'water'},
            'M-300 72 L-10 72 C60 50 110 120 165 104 S250 52 310 70 L600 70 '
            'L600 160 L310 160 C250 138 210 182 150 172 S60 130 -10 158 L-300 158Z',
            fill: 'water'),
        shape(
            {'water'},
            'M105 214 C135 196 195 200 210 222 C222 250 176 270 136 266 '
            'C102 262 88 232 105 214Z',
            fill: 'water'),
        shapePath({'pier'}, rectPath(58, 104, 10, 46, 1), fill: 'pier'),
        shapePath({'pier'}, rectPath(48, 142, 30, 8, 1), fill: 'pier'),
        shapePath({'pier'}, rectPath(226, 70, 8, 42, 1), fill: 'pier'),
        label(k('water-label water-halo'), 150, 142, 'River Avon', 20,
            'water-label',
            halo: 'water-halo', italic: true, spacing: 1),
        label(k('water-label water-halo'), 156, 240, 'Mill Pond', 15,
            'water-label',
            halo: 'water-halo', italic: true),
      ];

    case 3:
      const dots = Color(0x473C5A32); // rgba(60,90,50,.28)
      return [
        ..._mosaic(const [
          'wood', 'park', 'grass', 'meadow', //
          'heath', 'garden', 'cemetery', 'orchard', //
          'vineyard', 'farmland', 'sand', 'village-green'
        ], 4, 3, outlines: const {
          'park': 'park-outline'
        }),
        for (final p in const [
          [18, 22], [44, 34], [60, 16], [24, 58], [52, 66], [36, 84]
        ])
          shapePath({'wood'}, circlePath(p[0] + 0.0, p[1] + 0.0, 5), fill: dots),
        for (var c = 0; c < 3; c++)
          for (var r = 0; r < 3; r++)
            shapePath({'orchard'}, circlePath(245.0 + c * 18, 122.0 + r * 26, 4),
                fill: const Color(0x523C5A32)),
        for (var i = 0; i < 5; i++)
          shape({'vineyard'}, 'M${14 + i * 12} 214 L${14 + i * 12} 286',
              stroke: const Color(0x593C5A32), strokeWidth: 2),
        shapePath({'reserve'}, rectPath(2, 2, 221, 96, 8),
            stroke: 'reserve', strokeWidth: 3, dash: const [8, 5]),
      ];

    case 4:
      const types = [
        'building', 'b-residential', 'b-commercial', 'b-office', //
        'b-industrial', 'b-education', 'b-hospital', 'b-church', 'b-military'
      ];
      final out = <Feature>[
        _bg(),
        ...fixedRoad('M-300 100 L600 100', 6),
        ...fixedRoad('M-300 200 L600 200', 6),
        ...fixedRoad('M100 -300 L100 600', 6),
        ...fixedRoad('M200 -300 L200 600', 6),
      ];
      for (var i = 0; i < types.length; i++) {
        final key = types[i];
        final x = (i % 3) * 100.0, y = (i ~/ 3) * 100.0;
        final keys = {key, 'building-outline'};
        Feature b(Path p) => shapePath(keys, p,
            fill: key, stroke: 'building-outline', strokeWidth: 1.5);
        if (key == 'building') {
          for (final r in const [
            [14, 14, 30, 26], [52, 14, 34, 22], [14, 50, 22, 34], [44, 46, 42, 38]
          ]) {
            out.add(b(rectPath(x + r[0], y + r[1], r[2] + 0.0, r[3] + 0.0)));
          }
        } else if (key == 'b-church') {
          out.add(b(svgPath('M${x + 38} ${y + 14} h24 v22 h20 v24 h-20 v28 '
              'h-24 v-28 h-20 v-24 h20Z')));
        } else if (key == 'b-hospital') {
          out.add(b(rectPath(x + 16, y + 16, 68, 68, 3)));
          out.add(shape(const {},
              'M${x + 50} ${y + 36} v28 M${x + 36} ${y + 50} h28',
              stroke: const Color(0xFFC0392B), strokeWidth: 7, opacity: .55));
        } else if (key == 'b-industrial') {
          out.add(b(rectPath(x + 12, y + 22, 76, 58)));
          out.add(b(svgPath('M${x + 12} ${y + 22} l19 -10 v10 l19 -10 v10 '
              'l19 -10 v10 l19 -10 v10')));
        } else {
          out.add(b(rectPath(x + 16, y + 18, 68, 62, 3)));
        }
      }
      return out;

    case 5:
      return [
        ..._mosaic(const [
          'lu-industrial', 'lu-commercial', 'lu-retail', 'lu-garages', //
          'lu-port', 'lu-education', 'lu-hospital', 'lu-military', //
          'lu-construction', 'lu-railway', 'lu-allotments', 'lu-landfill'
        ], 4, 3),
        // hatching on the military cell (column 4, row 2)
        for (var i = 0; i < 5; i++)
          shape({'lu-military'},
              'M${234 + i * 10} 106 L${234 + i * 10 + 20} 194',
              stroke: const Color(0x40783C28), strokeWidth: 2),
        shape({'lu-railway'}, 'M78 210 L147 290',
            stroke: const Color(0xFF8A8A8A),
            strokeWidth: 3,
            dash: const [6, 4]),
      ];

    case 6:
      return [
        _bg(white),
        shapePath({'stadium'}, rectPath(6, 6, 176, 144, 12), fill: 'stadium'),
        shapePath({'track'}, rectPath(26, 26, 136, 104, 50),
            stroke: 'track', strokeWidth: 14),
        shapePath({'pitch'}, rectPath(54, 50, 80, 56), fill: 'pitch'),
        shape({'pitch'}, 'M94 50 v56 M54 50 h80 v56 h-80Z',
            stroke: white, strokeWidth: 1.6),
        shapePath({'pitch'}, circlePath(94, 78, 9),
            stroke: white, strokeWidth: 1.6),
        shapePath({'sports-centre'}, rectPath(190, 6, 104, 72, 6),
            fill: 'sports-centre'),
        shapePath({'playground'}, rectPath(190, 86, 104, 64, 6),
            fill: 'playground'),
        shape(
            {'golf'},
            'M10 166 C70 154 150 160 162 196 C176 240 140 296 80 294 '
            'C30 292 4 254 10 166Z',
            fill: 'golf'),
        shapePath({'golf'}, circlePath(110, 232, 10),
            fill: const Color(0x8CFFFFFF)),
        shape({'golf'}, 'M110 232 L110 208',
            stroke: const Color(0xFF7A5A3A), strokeWidth: 1.5),
        shape({'golf'}, 'M110 208 l12 4 -12 4Z', fill: const Color(0xFFD9534F)),
        shapePath({'theme-park'}, rectPath(172, 160, 122, 64, 6),
            fill: 'theme-park'),
        shapePath({'resort'}, rectPath(172, 232, 122, 62, 6), fill: 'resort'),
      ];

    case 7:
      List<Feature> lot(String key, double x, double y, double w, double h,
              String letter) =>
          [
            shapePath({key}, rectPath(x, y, w, h, 5),
                fill: key, stroke: const Color(0xFFBDB4A8), strokeWidth: 1),
            label({key}, x + w / 2, y + h / 2 + 8, letter, 22,
                const Color(0xFF4A6FA5),
                halo: null, weight: FontWeight.w800, opacity: .8),
          ];
      return [
        _bg(),
        shapePath({'aerodrome'}, rectPath(-300, -300, 900, 460),
            fill: 'aerodrome'),
        shapePath({'apron'}, rectPath(150, 20, 140, 110, 4), fill: 'apron'),
        shape({'taxiway'}, 'M-300 70 L150 70 M60 70 L60 150 M210 130 L210 150',
            stroke: 'taxiway', strokeWidth: 8, round: true),
        shapePath({'terminal'}, rectPath(196, 36, 80, 34, 3),
            fill: 'terminal',
            stroke: const Color(0xFFA39CB5),
            strokeWidth: 1.5),
        ...fixedRoad('M-300 168 L600 168', 6),
        ...lot('parking', 10, 186, 130, 48, 'P'),
        ...lot('parking-private', 156, 186, 134, 48, 'P'),
        ...lot('parking-customers', 10, 244, 130, 48, 'P'),
        ...lot('parking-bicycle', 156, 244, 134, 48, 'P bike'),
      ];

    case 8:
      return [
        _bg(),
        shapePath(const {}, rectPath(122, 176, 66, 40, 4),
            fill: const Color(0xFFE0DFDF)),
        ..._road('residential', 'M38 -300 L38 0 L46 300 L46 600', 5),
        ..._road('residential', 'M264 -300 L264 0 L256 300 L256 600', 5),
        ..._road('service', 'M212 150 L212 600', 3),
        ..._road('driveway', 'M100 196 L122 196', 2.5),
        ..._road('pedestrian', 'M122 230 L190 230', 6),
        ..._road('proposed',
            'M-300 256 L0 256 C90 242 200 264 300 248 L600 248', 3,
            dash: const [3, 6]),
        ..._road('busway', 'M-300 284 L0 284 L300 278 L600 278', 4),
        ..._road('construction',
            'M200 -300 L200 0 C214 36 236 84 300 92 L600 92', 4,
            dash: const [7, 6]),
        ..._road('tertiary',
            'M-300 154 L0 154 C100 144 200 164 300 146 L600 146', 6),
        ..._road('secondary',
            'M-300 114 L0 114 C90 122 210 102 300 114 L600 114', 7),
        ..._road(
            'primary', 'M92 -300 L92 0 C108 80 84 170 106 300 L106 600', 8),
        ..._road('trunk', 'M-300 70 L0 70 C100 62 200 80 300 68 L600 68', 9),
        ..._road(
            'motorway', 'M-300 28 L0 28 C110 40 190 16 300 30 L600 30', 11),
      ];

    case 9:
      List<Feature> cased(String key, String d, double w, Color fill) => [
            shape({key}, d, stroke: key, strokeWidth: w + 5, round: true),
            shape({key}, d, stroke: fill, strokeWidth: w, round: true),
          ];
      return [
        _bg(),
        ...cased('c-residential', 'M50 -300 L50 600', 6, white),
        ...cased('c-residential', 'M250 -300 L250 600', 6, white),
        ...cased('c-service', 'M150 186 L150 600', 4, white),
        ...cased('c-pedestrian', 'M-300 268 L600 268', 7,
            const Color(0xFFDDDDE8)),
        ...cased('c-tertiary',
            'M-300 226 L0 226 C100 216 200 236 300 220 L600 220', 7, white),
        ...cased(
            'c-secondary',
            'M-300 176 L0 176 C100 184 200 166 300 176 L600 176',
            8,
            const Color(0xFFF7FABF)),
        ...cased(
            'c-primary',
            'M-300 128 L0 128 C100 120 200 138 300 126 L600 126',
            9,
            const Color(0xFFFCD6A4)),
        ...cased('c-trunk', 'M-300 80 L0 80 C100 88 200 70 300 82 L600 82', 10,
            const Color(0xFFF9B29C)),
        ...cased('c-motorway',
            'M-300 32 L0 32 C110 42 190 20 300 32 L600 32', 12,
            const Color(0xFFE892A2)),
      ];

    case 10:
      Feature p(String key, String d, double w, List<double> dash) =>
          shape({key}, d, stroke: key, strokeWidth: w, dash: dash, round: true);
      return [
        _bg(const Color(0xFFC8FACC)),
        shape(const {},
            'M150 -300 L600 -300 L600 600 L170 600 C190 400 140 200 150 -300Z',
            fill: const Color(0xFFE7E0CF)),
        shape(
            const {},
            'M190 30 l30 -40 30 40Z M230 120 l26 -34 26 34Z '
            'M200 220 l22 -28 22 28Z',
            fill: const Color(0xFFD6CDB8)),
        p('footway', 'M-300 40 L0 40 C50 46 100 30 140 40', 3, const [5, 4]),
        p('path', 'M-300 82 L0 82 C40 70 90 96 140 84', 3, const [7, 5]),
        p('cycleway', 'M-300 124 L0 124 C40 130 100 118 140 126', 3,
            const [6, 4]),
        p('bridleway', 'M-300 166 L0 166 C50 160 90 174 140 166', 3,
            const [6, 4]),
        p('track', 'M-300 210 L0 210 C40 216 100 204 140 212', 5,
            const [12, 5]),
        // steps: short butt-ended ticks
        shape({'steps'}, 'M20 256 L130 256',
            stroke: 'steps', strokeWidth: 9, dash: const [2, 3]),
        p('sac-1', 'M160 290 C180 240 220 230 210 180', 3, const [4, 4]),
        p('sac-2', 'M210 180 C200 140 250 130 240 90', 3, const [4, 4]),
        p('sac-3', 'M240 90 C232 60 260 40 250 10', 3, const [4, 4]),
      ];

    case 11:
      return [
        _bg(),
        shapePath(const {}, rectPath(-300, 236, 900, 400),
            fill: const Color(0xFFAAD3DF)),
        shape({'rail'}, 'M-300 24 L600 24', stroke: 'rail', strokeWidth: 5),
        shape({'rail'}, 'M-300 24 L600 24',
            stroke: white, strokeWidth: 2.5, dash: const [10, 10]),
        shape({'subway'}, 'M-300 214 L600 214',
            stroke: 'subway', strokeWidth: 4, dash: const [10, 5]),
        for (var i = 0; i < 13; i++)
          shape(
              {'line-${i + 1}'},
              'M-300 ${160 + i * 7 - 42} L0 ${160 + i * 7 - 42} '
              'C80 ${160 + i * 7 - 42} 120 ${110 + i * 7 - 42} '
              '200 ${110 + i * 7 - 42} L600 ${110 + i * 7 - 42}',
              stroke: 'line-${i + 1}',
              strokeWidth: 4.5),
        shape({'ferry'}, 'M10 290 C80 250 210 300 290 256',
            stroke: 'ferry', strokeWidth: 3, dash: const [8, 6]),
      ];

    case 12:
      const rows = [
        ['rl-motorway', 'M4', 0xFFE892A2, 11.0],
        ['rl-trunk', 'A40 Western Avenue', 0xFFF9B29C, 10.0],
        ['rl-primary', 'High Street', 0xFFFCD6A4, 9.0],
        ['rl-secondary', 'Church Road', 0xFFF7FABF, 8.0],
        ['rl-tertiary', 'Mill Lane', 0xFFFFFFFF, 7.0],
        ['rl-residential', 'Elm Close', 0xFFFFFFFF, 6.0],
      ];
      return [
        _bg(),
        for (var i = 0; i < rows.length; i++) ...[
          ...fixedRoad('M-300 ${28 + i * 48} L600 ${28 + i * 48}',
              rows[i][3] as double,
              fill: Color(rows[i][2] as int)),
          label(
              {rows[i][0] as String, 'rl-halo'},
              150,
              28 + i * 48 - (rows[i][3] as double) / 2 - 6,
              rows[i][1] as String,
              14,
              rows[i][0] as String,
              halo: 'rl-halo',
              weight: FontWeight.w600),
        ],
      ];

    case 13:
      return [
        _bg(),
        shapePath(const {}, rectPath(-300, 210, 900, 400),
            fill: const Color(0xFFAAD3DF)),
        shape(const {}, 'M200 -300 L600 -300 L600 70 C260 80 230 30 200 -300Z',
            fill: const Color(0xFFDDECEC)),
        shapePath(const {}, rectPath(14, 96, 78, 56, 6),
            fill: const Color(0xFFC8FACC)),
        shapePath(const {}, rectPath(200, 96, 94, 44, 6),
            fill: const Color(0xFFADD19E)),
        shapePath(const {}, rectPath(200, 146, 94, 52, 6),
            fill: const Color(0xFF9CC58E)),
        shapePath(const {}, rectPath(108, 140, 76, 52, 4),
            fill: const Color(0xFFEBDBE8)),
        shapePath(const {}, rectPath(118, 100, 40, 26, 2),
            fill: const Color(0xFFD9D0C9), stroke: const Color(0xFFB8A99C)),
        label({'pl-country'}, 110, 30, 'F R A N C E', 20, 'pl-country',
            weight: FontWeight.w700),
        label({'pl-state'}, 110, 54, 'Normandy', 14, 'pl-state', italic: true),
        label({'pl-glacier'}, 254, 30, 'Glacier', 12, 'pl-glacier',
            italic: true),
        label({'pl-city'}, 150, 88, 'Rouen', 18, 'pl-city',
            weight: FontWeight.w700),
        label({'pl-building'}, 138, 118, 'Hall', 10, 'pl-building'),
        label({'pl-park'}, 53, 128, 'Park', 12, 'pl-park', italic: true),
        label({'pl-wood'}, 247, 122, 'Wood', 12, 'pl-wood', italic: true),
        label({'pl-forest'}, 247, 176, 'Forest', 12, 'pl-forest',
            italic: true),
        label({'pl-landuse'}, 146, 170, 'Depot', 11, 'pl-landuse',
            italic: true),
        label({'pl-suburb'}, 60, 186, 'ST-SEVER', 11, 'pl-suburb', spacing: 2),
        label({'pl-water'}, 150, 258, 'The Seine', 16, 'pl-water',
            italic: true),
      ];

    case 14:
      const pois = [
        ['poi-food', 'Café Nord'], ['poi-shop', 'Bakery'], //
        ['poi-sport', 'Gym'], ['poi-craft', 'Pottery'], //
        ['poi-tourism', 'Viewpoint'], ['poi-accom', 'Hotel Rex'], //
        ['poi-historic', 'Old Mill'], ['poi-amenity', 'Library'],
      ];
      return [
        _bg(),
        ...fixedRoad('M150 -300 L150 600', 6),
        ...fixedRoad('M-300 150 L600 150', 6),
        for (var i = 0; i < pois.length; i++)
          ..._poi(pois[i][0], pois[i][1], i.isOdd ? 225 : 75,
              36.0 + (i ~/ 2) * 72),
      ];

    case 15:
      return [
        _bg(),
        shape(
            {'border-zone'},
            'M-300 96 L40 96 C110 70 190 120 300 84 L600 84 L600 124 L300 124 '
            'C190 160 110 110 40 136 L-300 136Z',
            fill: 'border-zone',
            opacity: .5),
        shape({'admin-outer'},
            'M-300 116 L40 116 C110 90 190 140 300 104 L600 104',
            stroke: 'admin-outer', strokeWidth: 5, dash: const [14, 5, 3, 5]),
        shape({'admin-inner'}, 'M150 116 C140 170 170 220 150 600',
            stroke: 'admin-inner', strokeWidth: 2.5, dash: const [8, 5]),
        shape(
            {'national-park'},
            'M20 170 C60 150 120 160 126 200 C132 250 90 290 40 280 '
            'C0 270 -6 200 20 170Z',
            fill: const Color(0x1F4D9F4D),
            stroke: 'national-park',
            strokeWidth: 3),
        shape({'aboriginal'}, 'M184 160 L290 168 L284 280 L176 270Z',
            fill: const Color(0x1FB08257)),
        shape({'aboriginal'}, 'M184 160 L290 168 L284 280 L176 270Z',
            stroke: 'aboriginal', strokeWidth: 3, dash: const [10, 4]),
      ];

    case 16:
      const keys = [
        'acc-private', 'acc-permit', 'acc-destination', 'acc-delivery', //
        'toll', 'lit', 'unlit', //
        'surf-paved', 'surf-unpaved', 'smooth-good', 'smooth-bad'
      ];
      return [
        _bg(),
        for (var i = 0; i < keys.length; i++) ...[
          ...fixedRoad('M-300 ${18 + i * 26.5} L600 ${18 + i * 26.5}', 9),
          shape({keys[i]}, 'M-300 ${18 + i * 26.5} L600 ${18 + i * 26.5}',
              stroke: keys[i],
              strokeWidth: 5,
              dash: i < 4
                  ? const [3, 4]
                  : i < 7
                      ? const [10, 4]
                      : const [18, 3]),
        ],
      ];

    case 17:
      const route = 'M80 300 L80 170 L220 170 L220 60';
      return [
        _bg(),
        ...fixedRoad('M-300 60 L600 60', 8),
        ...fixedRoad('M-300 170 L600 170', 8),
        ...fixedRoad('M80 -300 L80 600', 8),
        ...fixedRoad('M220 -300 L220 600', 8),
        for (final x in const [110, 150, 190, 250, 290])
          shape({'oneway'}, 'M$x 56 l8 4 -8 4Z', fill: 'oneway'),
        shape({'route'}, route, stroke: white, strokeWidth: 9, roundJoin: true),
        shape({'route'}, route,
            stroke: 'route', strokeWidth: 6, roundJoin: true),
        shape(
            {'gpx'},
            'M10 230 C30 200 50 250 70 220 S110 200 130 240 S170 260 190 230 '
            'S240 200 290 236',
            stroke: 'gpx',
            strokeWidth: 3),
        shape({'ruler'}, 'M110 112 L270 112',
            stroke: 'ruler', strokeWidth: 2, dash: const [6, 4]),
        shapePath({'ruler'}, circlePath(110, 112, 4), fill: 'ruler'),
        shapePath({'ruler'}, circlePath(270, 112, 4), fill: 'ruler'),
        label({'ruler'}, 190, 104, '250 m', 12, 'ruler',
            weight: FontWeight.w600),
        for (final p in const [
          [80, 286], [220, 74]
        ]) ...[
          shape(
              {'marker'},
              'M${p[0]} ${p[1]} c-9 -12 -12 -18 -12 -24 a12 12 0 0 1 24 0 '
              'c0 6 -3 12 -12 24Z',
              fill: 'marker',
              stroke: white,
              strokeWidth: 2),
          shapePath({'marker'}, circlePath(p[0] + 0.0, p[1] - 24.0, 4),
              fill: white),
        ],
      ];
  }
  throw ArgumentError('No preview for category $num');
}

/// POI: a coloured dot with the name's initial, and the name below it.
List<Feature> _poi(String key, String name, double x, double y) {
  final keys = {key, '$key-h'};
  return [
    shapePath(keys, circlePath(x, y, 11), fill: key),
    label(keys, x, y + 4.5, name[0], 12, white,
        halo: null, weight: FontWeight.w700),
    label(keys, x, y + 30, name, 13, key,
        halo: '$key-h', weight: FontWeight.w600),
  ];
}
