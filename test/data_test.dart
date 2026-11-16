import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/data/categories.dart';
import 'package:osm_editor/state/style_controller.dart';

void main() {
  test('there are 17 categories with the colour counts from the spec', () {
    expect(categories.length, 17);
    expect(categories.map((c) => c.num), List.generate(17, (i) => i + 1));
    expect(categories.map((c) => c.colorCount),
        [3, 4, 14, 10, 12, 8, 8, 12, 8, 9, 16, 7, 11, 16, 5, 11, 5]);
  });

  test('keys are unique per category and every default is a valid colour', () {
    for (final cat in categories) {
      final keys = cat.items.map((i) => i.key).toList();
      expect(keys.toSet().length, keys.length, reason: 'category ${cat.num}');
      for (final item in cat.items) {
        expect(parseHexColor(item.defaultHex), isNotNull, reason: item.key);
        if (cat.hasVariants) {
          expect(parseHexColor(item.lowZoomHex!), isNotNull, reason: item.key);
        } else {
          expect(item.lowZoomHex, isNull);
        }
      }
    }
  });

  test('only Roads (fill) has Standard / Low zoom variants', () {
    expect(categories.where((c) => c.hasVariants).map((c) => c.num), [8]);
    expect(categories[7].modes, ['Standard', 'Low zoom']);
  });

  test('hex parsing and formatting', () {
    expect(parseHexColor('#AaBbCc'), const Color(0xFFAABBCC));
    expect(parseHexColor('aabbcc'), const Color(0xFFAABBCC));
    expect(parseHexColor('  #000000 '), const Color(0xFF000000));
    for (final bad in ['', '#', '#abc', '#aabbc', '#aabbccd', 'ggghhh', '##aabbcc']) {
      expect(parseHexColor(bad), isNull, reason: bad);
    }
    expect(colorToHex(const Color(0xFF0A0B0C)), '#0a0b0c');
    expect(colorToHex(const Color(0x800A0B0C)), '#0a0b0c');
  });

  group('StyleController', () {
    test('starts with the defaults, namespaced per category', () {
      final s = StyleController();
      expect(s.colorOf(1, 'residential'), const Color(0xFFE0DFDF));
      expect(s.colorOf(8, 'residential'), const Color(0xFFFFFFFF));
      expect(s.colorOf(8, 'residential', lowZoom: true), const Color(0xFFDDD6C8));
      expect(s.colorOf(6, 'track'), const Color(0xFF74DCBA));
      expect(s.colorOf(10, 'track'), const Color(0xFF996600));
      expect(s.dirty, isFalse);
      expect(() => s.colorOf(1, 'nope'), throwsArgumentError);
      expect(() => s.setColor(1, 'nope', const Color(0xFF000000)), throwsArgumentError);
    });

    test('setColor notifies, marks dirty and keeps variants independent', () {
      final s = StyleController();
      var calls = 0;
      s.addListener(() => calls++);
      final rev = s.revision;
      s.setColor(8, 'motorway', const Color(0xFF010203), lowZoom: true);
      expect(calls, 1);
      expect(s.revision, greaterThan(rev));
      expect(s.dirty, isTrue);
      expect(s.colorOf(8, 'motorway', lowZoom: true), const Color(0xFF010203));
      expect(s.colorOf(8, 'motorway'), const Color(0xFFE892A2));
      // same value again: no notification
      s.setColor(8, 'motorway', const Color(0xFF010203), lowZoom: true);
      expect(calls, 1);
      // alpha is dropped
      s.setColor(1, 'land', const Color(0x10111213));
      expect(s.colorOf(1, 'land'), const Color(0xFF111213));
    });

    test('shown colour follows the selected variant', () {
      final s = StyleController();
      expect(s.variantOf(8), 0);
      s.setVariant(8, 1);
      expect(s.shownColor(8, 'trunk'), const Color(0xFFF6936F));
      s.setShownColor(8, 'trunk', const Color(0xFF222222));
      expect(s.colorOf(8, 'trunk', lowZoom: true), const Color(0xFF222222));
      expect(s.colorOf(8, 'trunk'), const Color(0xFFF9B29C));
      // categories without variants ignore setVariant
      s.setVariant(1, 1);
      expect(s.variantOf(1), 0);
      s.setVariant(8, 5);
      expect(s.variantOf(8), 1);
    });

    test('resetCategory resets both variants of that category only', () {
      final s = StyleController();
      s.setColor(8, 'motorway', const Color(0xFF000001));
      s.setColor(8, 'motorway', const Color(0xFF000002), lowZoom: true);
      s.setColor(2, 'water', const Color(0xFF000003));
      s.resetCategory(8);
      expect(s.colorOf(8, 'motorway'), const Color(0xFFE892A2));
      expect(s.colorOf(8, 'motorway', lowZoom: true), const Color(0xFFE66E89));
      expect(s.colorOf(2, 'water'), const Color(0xFF000003));
    });
  });
}
