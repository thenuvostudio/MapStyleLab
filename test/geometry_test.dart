import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/data/categories.dart';
import 'package:osm_editor/state/style_controller.dart';
import 'package:osm_editor/widgets/cylinder.dart';
import 'package:osm_editor/widgets/previews/category_previews.dart';
import 'package:osm_editor/widgets/previews/map_draw.dart';
import 'package:osm_editor/widgets/previews/overview_features.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('cylinder geometry', () {
    const geo = CylinderGeometry(count: 17, faceWidth: 400, perspective: 2000);

    test('step and radius follow the spec formulas', () {
      expect(geo.stepDeg, closeTo(360 / 17, 1e-9));
      expect(geo.radius, closeTo(200 / math.tan(math.pi / 17) + 20, 1e-9));
    });

    test('the front panel is not transformed', () {
      final m = geo.faceMatrix(0);
      for (final pt in const [Offset(0, 0), Offset(-200, 300), Offset(200, -300)]) {
        final out = MatrixUtils.transformPoint(m, pt);
        expect(out.dx, closeTo(pt.dx, 1e-9));
        expect(out.dy, closeTo(pt.dy, 1e-9));
      }
    });

    test('neighbours sit left / right, symmetric, with a gap, and smaller', () {
      final right = geo.projectedCenterX(1), left = geo.projectedCenterX(-1);
      expect(right, greaterThan(0));
      expect(left, closeTo(-right, 1e-9));
      // inner edge of the right neighbour is beyond the front panel's edge
      final m = geo.faceMatrix(1);
      final w = m.storage[3] * -200 + m.storage[15];
      final innerX = (m.storage[0] * -200 + m.storage[12]) / w;
      expect(innerX, greaterThan(200));
      // perspective: farther panels shrink
      expect(w, greaterThan(1));
      expect(geo.projectedCenterX(2), greaterThan(right));
    });

    test('wrap keeps offsets in [-n/2, n/2)', () {
      expect(CylinderGeometry.wrap(0, 17), 0);
      expect(CylinderGeometry.wrap(16, 17), -1);
      expect(CylinderGeometry.wrap(-16, 17), 1);
      expect(CylinderGeometry.wrap(8, 17), 8);
      expect(CylinderGeometry.wrap(9, 17), -8);
      expect(CylinderGeometry.wrap(17 * 5 + 2.5, 17), 2.5);
      expect(CylinderGeometry.wrap(-17 * 5 - 2.5, 17), -2.5);
    });
  });

  group('map previews', () {
    void paint(MapPainter p) {
      final recorder = PictureRecorder();
      p.paint(Canvas(recorder), const Size(320, 240));
      recorder.endRecording().dispose();
    }

    test('every colour setting has a visible feature on its preview', () {
      for (final cat in categories) {
        final used = previewFeatures(cat.num).expand((f) => f.keys).toSet();
        expect(used, cat.items.map((i) => i.key).toSet(),
            reason: 'category ${cat.num}');
      }
    });

    test('every preview paints, plain and with each key highlighted', () {
      final style = StyleController();
      for (final cat in categories) {
        for (final highlight in [null, ...cat.items.map((i) => i.key)]) {
          paint(MapPainter(
            features: previewFeatures(cat.num),
            resolve: (key) => style.colorOf(cat.num, key),
            revision: 0,
            highlight: highlight,
            roadScale: cat.hasVariants ? 0.55 : 1,
          ));
        }
      }
    });

    test('the overview paints and only uses known colours', () {
      final style = StyleController();
      final seen = <String>{};
      paint(MapPainter(
        features: overviewFeatures,
        revision: 0,
        viewBox: const Rect.fromLTWH(0, 0, overviewWidth, overviewHeight),
        resolve: (id) {
          seen.add(id);
          final dot = id.indexOf('.');
          return style.colorOf(int.parse(id.substring(0, dot)), id.substring(dot + 1));
        },
      ));
      // it combines every category except the pure overlay ones it has no room for
      final cats = seen.map((id) => int.parse(id.split('.').first)).toSet();
      expect(cats, containsAll(List.generate(17, (i) => i + 1)));
    });

    test('repaints only when something visible changed', () {
      MapPainter p({int revision = 0, String? highlight, double roadScale = 1}) =>
          MapPainter(
              features: previewFeatures(1),
              resolve: (_) => const Color(0xFF000000),
              revision: revision,
              highlight: highlight,
              roadScale: roadScale);
      expect(p().shouldRepaint(p()), isFalse);
      expect(p(revision: 1).shouldRepaint(p()), isTrue);
      expect(p(highlight: 'land').shouldRepaint(p()), isTrue);
      expect(p(roadScale: .55).shouldRepaint(p()), isTrue);
    });
  });
}
