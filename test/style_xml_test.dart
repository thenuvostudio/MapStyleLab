import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/data/categories.dart';
import 'package:osm_editor/io/style_xml.dart';
import 'package:osm_editor/state/style_controller.dart';
import 'package:xml/xml.dart';

void main() {
  test('export contains every colour and is well-formed', () {
    final s = StyleController();
    final xml = s.exportXml();
    final doc = XmlDocument.parse(xml);
    expect(doc.rootElement.name.local, 'renderingStyle');
    final constants = doc.findAllElements('renderingConstant').toList();
    final total = categories.fold<int>(
        0, (n, c) => n + c.colorCount * (c.hasVariants ? 2 : 1));
    expect(total, 159 + 12);
    expect(constants.length, total);
    expect(xml, contains('name="osmEditor.c2.water" value="#aad3df"'));
    expect(xml, contains('name="osmEditor.c8.motorway.lowZoom" value="#e66e89"'));
  });

  test('export → import round-trips every edited colour', () {
    final a = StyleController();
    var n = 0;
    for (final cat in categories) {
      for (final item in cat.items) {
        a.setColor(cat.num, item.key, Color(0xFF000000 | (0x010305 * ++n) & 0xFFFFFF));
        if (cat.hasVariants) {
          a.setColor(cat.num, item.key, Color(0xFF000000 | (0x020507 * ++n) & 0xFFFFFF),
              lowZoom: true);
        }
      }
    }
    final b = StyleController();
    final count = b.importXml('style.xml', a.exportXml());
    expect(count, 171);
    for (final cat in categories) {
      for (final item in cat.items) {
        expect(b.colorOf(cat.num, item.key), a.colorOf(cat.num, item.key));
        if (cat.hasVariants) {
          expect(b.colorOf(cat.num, item.key, lowZoom: true),
              a.colorOf(cat.num, item.key, lowZoom: true));
        }
      }
    }
    expect(b.dirty, isFalse);
    expect(b.fileName, 'style.xml');
  });

  test('invalid XML throws and leaves the style untouched', () {
    final s = StyleController();
    final before = s.exportXml();
    for (final bad in ['', 'not xml', '<a><b></a>', '<?xml version="1.0"?>']) {
      expect(() => s.importXml('bad.xml', bad), throwsFormatException, reason: bad);
    }
    expect(s.exportXml(), before);
    expect(s.fileName, StyleXml.defaultFileName);
    expect(s.hasImportedFile, isFalse);
  });

  test('import reads #rgb / #aarrggbb, skips unknown names and bad values', () {
    final s = StyleController();
    final n = s.importXml('x.render.xml', '''
<renderingStyle name="x">
  <renderingConstant name="osmEditor.c2.water" value="#abc"/>
  <group><renderingConstant name="osmEditor.c2.pier" value="#80112233"/></group>
  <renderingConstant name="osmEditor.c2.water-label" value="red"/>
  <renderingConstant name="osmEditor.c99.nope" value="#000000"/>
  <renderingConstant name="osmEditor.c1.land.lowZoom" value="#000000"/>
  <renderingConstant name="waterColor" value="#000000"/>
</renderingStyle>''');
    expect(n, 2);
    expect(s.colorOf(2, 'water'), const Color(0xFFAABBCC));
    expect(s.colorOf(2, 'pier'), const Color(0xFF112233));
    expect(s.colorOf(2, 'water-label'), const Color(0xFF4D80B3));
    expect(s.colorOf(1, 'land'), const Color(0xFFF2EFE9));
  });

  test('saving writes edits back into the imported file and keeps the rest', () {
    final s = StyleController();
    s.importXml('mine.render.xml', '''<?xml version="1.0" encoding="UTF-8"?>
<renderingStyle name="mine" depends="default">
  <!-- keep me -->
  <renderingAttribute name="defaultColor"><case attrColorValue="#f1eae4"/></renderingAttribute>
  <renderingConstant name="osmEditor.c2.water" value="#ff101010"/>
</renderingStyle>''');
    expect(s.colorOf(2, 'water'), const Color(0xFF101010));
    s.setColor(2, 'water', const Color(0xFF445566));
    s.setColor(17, 'route', const Color(0xFF778899));
    expect(s.dirty, isTrue);

    final out = s.exportXml();
    final doc = XmlDocument.parse(out);
    expect(doc.rootElement.getAttribute('name'), 'mine');
    expect(out, contains('<!-- keep me -->'));
    expect(out, contains('attrColorValue="#f1eae4"'));
    // alpha prefix of the original value is preserved
    expect(out, contains('name="osmEditor.c2.water" value="#ff445566"'));
    // colours missing from the file are appended
    expect(out, contains('name="osmEditor.c17.route" value="#778899"'));
    expect(doc.findAllElements('renderingConstant').length, 171);

    // and the result imports back identically
    final again = StyleController()..importXml('mine.render.xml', out);
    expect(again.colorOf(2, 'water'), const Color(0xFF445566));
    expect(again.colorOf(17, 'route'), const Color(0xFF778899));
    expect(again.exportXml(), out);
  });

  test('a valid XML file without editor colours imports zero colours', () {
    final s = StyleController();
    expect(s.importXml('map.osm', '<osm version="0.6"><node id="1"/></osm>'), 0);
    expect(s.fileName, 'map.osm');
    final out = s.exportXml();
    expect(out, contains('<node id="1"/>'));
    expect(XmlDocument.parse(out).findAllElements('renderingConstant').length, 171);
  });
}
