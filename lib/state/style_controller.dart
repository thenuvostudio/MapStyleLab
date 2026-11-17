import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import '../data/categories.dart';
import '../io/style_xml.dart';

/// Single source of truth for every colour (section 8, "Data model").
///
/// Colours are namespaced by category (`c8.residential` ≠ `c1.residential`).
/// Categories with a Low zoom variant keep a second, independent set of values.
class StyleController extends ChangeNotifier {
  StyleController() {
    _loadDefaults();
  }

  final Map<String, Color> _standard = {};
  final Map<String, Color> _lowZoom = {};
  final Map<int, int> _variant = {};

  String? _baseXml;
  String _fileName = StyleXml.defaultFileName;
  bool _dirty = false;
  int _revision = 0;

  /// Increases on every change; lets painters know when to repaint.
  int get revision => _revision;

  @override
  void notifyListeners() {
    _revision++;
    super.notifyListeners();
  }

  /// Name used when saving (the imported file's name, if any).
  String get fileName => _fileName;

  /// True when there are edits that have not been saved.
  bool get dirty => _dirty;

  bool get hasImportedFile => _baseXml != null;

  static StyleCategory categoryOf(int num) =>
      categories.firstWhere((c) => c.num == num);

  void _loadDefaults() {
    for (final cat in categories) {
      _loadCategoryDefaults(cat);
    }
  }

  void _loadCategoryDefaults(StyleCategory cat) {
    for (final item in cat.items) {
      final id = StyleXml.id(cat.num, item.key);
      _standard[id] = parseHexColor(item.defaultHex)!;
      if (cat.hasVariants) {
        _lowZoom[id] = parseHexColor(item.lowZoomHex ?? item.defaultHex)!;
      }
    }
  }

  Color colorOf(int num, String key, {bool lowZoom = false}) {
    final id = StyleXml.id(num, key);
    final color = (lowZoom ? _lowZoom[id] : null) ?? _standard[id];
    if (color == null) throw ArgumentError('Unknown colour $id');
    return color;
  }

  /// Colour of [key] in the variant currently shown for category [num].
  Color shownColor(int num, String key) =>
      colorOf(num, key, lowZoom: variantOf(num) == 1);

  void setColor(int num, String key, Color color, {bool lowZoom = false}) {
    final id = StyleXml.id(num, key);
    if (!_standard.containsKey(id)) throw ArgumentError('Unknown colour $id');
    final opaque = color.withAlpha(255);
    final target = lowZoom && _lowZoom.containsKey(id) ? _lowZoom : _standard;
    if (target[id] == opaque) return;
    target[id] = opaque;
    _dirty = true;
    notifyListeners();
  }

  /// Sets [key] in the variant currently shown for category [num].
  void setShownColor(int num, String key, Color color) =>
      setColor(num, key, color, lowZoom: variantOf(num) == 1);

  /// 0 = standard, 1 = low zoom.
  int variantOf(int num) => _variant[num] ?? 0;

  /// A value that changes whenever anything shown for category [num] changes
  /// (its variant or any colour of the shown variant). Lets a cached picture
  /// of that category's panel know when it is out of date.
  int categorySignature(int num) {
    final cat = categoryOf(num);
    return Object.hash(
      variantOf(num),
      Object.hashAll([
        for (final item in cat.items) shownColor(num, item.key).toARGB32(),
      ]),
    );
  }

  void setVariant(int num, int variant) {
    if (!categoryOf(num).hasVariants || variant < 0 || variant > 1) return;
    if (variantOf(num) == variant) return;
    _variant[num] = variant;
    notifyListeners();
  }

  /// Resets every colour of the category, in both variants.
  void resetCategory(int num) {
    _loadCategoryDefaults(categoryOf(num));
    _dirty = true;
    notifyListeners();
  }

  /// Loads colours from an XML style file. Returns how many colours were read.
  ///
  /// Throws a [FormatException] when [text] is not valid XML; the current
  /// style is then left untouched.
  int importXml(String name, String text) {
    final parsed = StyleXml.parse(text);
    _standard.addAll(parsed.standard);
    _lowZoom.addAll(parsed.lowZoom);
    _baseXml = text;
    _fileName = name;
    _dirty = false;
    notifyListeners();
    return parsed.count;
  }

  /// The current style as XML (edits written back into the imported file).
  String exportXml() => StyleXml.write(colorOf, baseXml: _baseXml);

  void markSaved() {
    if (!_dirty) return;
    _dirty = false;
    notifyListeners();
  }
}
