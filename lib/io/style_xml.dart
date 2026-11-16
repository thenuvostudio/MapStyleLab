import 'dart:ui';

import 'package:xml/xml.dart';

import '../data/categories.dart';

/// Import / export of the style as XML.
///
/// ASSUMPTION (spec open question 1): the file is an OsmAnd-style rendering
/// file (`<renderingStyle>`), and every editor colour is stored as
/// `<renderingConstant name="osmEditor.c<category>.<key>[.lowZoom]" value="#rrggbb"/>`.
/// Anything else in an imported file is kept untouched when saving.
abstract final class StyleXml {
  static const defaultFileName = 'osm-editor.render.xml';
  static const _prefix = 'osmEditor.';
  static const _lowSuffix = '.lowZoom';

  /// Controller id of a colour: `c8.motorway`.
  static String id(int num, String key) => 'c$num.$key';

  static String constantName(int num, String key, {bool lowZoom = false}) =>
      '$_prefix${id(num, key)}${lowZoom ? _lowSuffix : ''}';

  static final RegExp _rgb = RegExp(r'^#([0-9a-fA-F]{3})$');
  static final RegExp _rrggbb = RegExp(r'^#([0-9a-fA-F]{6})$');
  static final RegExp _aarrggbb = RegExp(r'^#([0-9a-fA-F]{2})([0-9a-fA-F]{6})$');

  /// Accepts `#rgb`, `#rrggbb` and `#aarrggbb` (alpha is ignored).
  static Color? parseColorValue(String? raw) {
    if (raw == null) return null;
    final v = raw.trim();
    final m3 = _rgb.firstMatch(v);
    if (m3 != null) {
      final s = m3.group(1)!;
      return parseHexColor('#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}');
    }
    if (_rrggbb.hasMatch(v)) return parseHexColor(v);
    final m8 = _aarrggbb.firstMatch(v);
    if (m8 != null) return parseHexColor('#${m8.group(2)}');
    return null;
  }

  static XmlDocument _parseDocument(String text) {
    try {
      final doc = XmlDocument.parse(text);
      doc.rootElement; // throws when there is no root element
      return doc;
    } catch (_) {
      throw const FormatException('Not valid XML');
    }
  }

  /// Valid ids → whether they have a low zoom variant.
  static final Map<String, bool> _knownIds = {
    for (final cat in categories)
      for (final item in cat.items) id(cat.num, item.key): cat.hasVariants,
  };

  /// Reads the editor colours out of [text].
  ///
  /// Throws a [FormatException] when [text] is not well-formed XML.
  static ParsedStyle parse(String text) {
    final doc = _parseDocument(text);
    final standard = <String, Color>{};
    final lowZoom = <String, Color>{};
    for (final el in doc.descendants.whereType<XmlElement>()) {
      final name = el.getAttribute('name');
      if (name == null || !name.startsWith(_prefix)) continue;
      final color = parseColorValue(el.getAttribute('value'));
      if (color == null) continue;
      var key = name.substring(_prefix.length);
      final low = key.endsWith(_lowSuffix);
      if (low) key = key.substring(0, key.length - _lowSuffix.length);
      final hasVariants = _knownIds[key];
      if (hasVariants == null) continue;
      if (low) {
        if (hasVariants) lowZoom[key] = color;
      } else {
        standard[key] = color;
      }
    }
    return ParsedStyle(standard, lowZoom);
  }

  /// Writes the style. With [baseXml] (a previously imported file) the
  /// colours are written back into that document and the rest is preserved;
  /// otherwise a new document is created.
  static String write(
    Color Function(int num, String key, {bool lowZoom}) colorOf, {
    String? baseXml,
  }) {
    if (baseXml != null) {
      try {
        return _writeInto(_parseDocument(baseXml), colorOf);
      } on FormatException {
        // fall through to a fresh document
      }
    }
    final b = StringBuffer()
      ..writeln('<?xml version="1.0" encoding="UTF-8"?>')
      ..writeln('<renderingStyle name="Osm Editor" depends="default" version="1">');
    for (final cat in categories) {
      b.writeln('  <!-- ${cat.num.toString().padLeft(2, '0')} ${cat.title} -->');
      for (final item in cat.items) {
        b.writeln('  <renderingConstant name="${constantName(cat.num, item.key)}" '
            'value="${colorToHex(colorOf(cat.num, item.key))}"/>');
        if (cat.hasVariants) {
          b.writeln('  <renderingConstant '
              'name="${constantName(cat.num, item.key, lowZoom: true)}" '
              'value="${colorToHex(colorOf(cat.num, item.key, lowZoom: true))}"/>');
        }
      }
    }
    b.writeln('</renderingStyle>');
    return b.toString();
  }

  static String _writeInto(
    XmlDocument doc,
    Color Function(int num, String key, {bool lowZoom}) colorOf,
  ) {
    final existing = <String, List<XmlElement>>{};
    for (final el in doc.descendants.whereType<XmlElement>()) {
      final name = el.getAttribute('name');
      if (name != null && name.startsWith(_prefix)) {
        existing.putIfAbsent(name, () => []).add(el);
      }
    }
    final root = doc.rootElement;
    void put(String name, Color color) {
      final hex = colorToHex(color);
      final found = existing[name];
      if (found != null) {
        for (final el in found) {
          // keep an alpha prefix (#aarrggbb) if the file used one
          final m8 = _aarrggbb.firstMatch(el.getAttribute('value')?.trim() ?? '');
          el.setAttribute(
              'value', m8 != null ? '#${m8.group(1)}${hex.substring(1)}' : hex);
        }
      } else {
        final el = XmlDocument.parse(
                '<renderingConstant name="$name" value="$hex"/>')
            .rootElement
            .copy();
        root.children
          ..add(XmlText('  '))
          ..add(el)
          ..add(XmlText('\n'));
      }
    }

    for (final cat in categories) {
      for (final item in cat.items) {
        put(constantName(cat.num, item.key), colorOf(cat.num, item.key));
        if (cat.hasVariants) {
          put(constantName(cat.num, item.key, lowZoom: true),
              colorOf(cat.num, item.key, lowZoom: true));
        }
      }
    }
    return doc.toXmlString();
  }
}

class ParsedStyle {
  const ParsedStyle(this.standard, this.lowZoom);

  /// Keyed by controller id (`c8.motorway`).
  final Map<String, Color> standard;
  final Map<String, Color> lowZoom;

  int get count => standard.length + lowZoom.length;
}
