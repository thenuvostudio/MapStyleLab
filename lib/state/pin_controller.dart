import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../data/pins.dart';

/// Live state of one pin type.
class PinState {
  PinState(this.on, this.pinZoom, this.nameZoom);
  bool on;
  int pinZoom;
  int nameZoom;
}

/// Which pins are shown and from which zoom level (desktop Pins cards and
/// the overview map's pins).
class PinController extends ChangeNotifier {
  PinController() {
    for (final t in pinTypes) {
      _state[t.id] = PinState(t.on, t.pinZoom, t.nameZoom);
    }
  }

  final Map<String, PinState> _state = {};
  int _revision = 0;

  /// Increases on every change.
  int get revision => _revision;

  @override
  void notifyListeners() {
    _revision++;
    super.notifyListeners();
  }

  PinState of(String id) => _state[id]!;

  static Iterable<PinType> typesOf(String category) =>
      pinTypes.where((t) => t.category == category);

  int get shownCount => _state.values.where((s) => s.on).length;

  /// True when any pin type of [category] is shown.
  bool categoryOn(String category) =>
      typesOf(category).any((t) => of(t.id).on);

  int categoryShownCount(String category) =>
      typesOf(category).where((t) => of(t.id).on).length;

  /// The earliest zoom a pin of [category] appears from (among the shown
  /// types, or all types when none is shown).
  int categoryZoom(String category) {
    final types = typesOf(category).toList();
    final shown = types.where((t) => of(t.id).on).toList();
    return (shown.isEmpty ? types : shown)
        .map((t) => of(t.id).pinZoom)
        .reduce(math.min);
  }

  /// True when some pin of [category] is drawn at zoom [level].
  bool visibleAt(String category, int level) => typesOf(category)
      .any((t) => of(t.id).on && of(t.id).pinZoom <= level);

  void setOn(String id, bool on) => setAllOn([id], on);

  void setAllOn(Iterable<String> ids, bool on) {
    var changed = false;
    for (final id in ids) {
      final s = of(id);
      if (s.on != on) {
        s.on = on;
        changed = true;
      }
    }
    if (changed) notifyListeners();
  }

  /// Moves when the pin appears by [delta] levels. Its name keeps its zoom,
  /// unless it would then appear before the pin.
  void stepPin(String id, int delta) {
    final s = of(id);
    final z = (s.pinZoom + delta).clamp(pinZoomMin, pinZoomMax);
    if (z == s.pinZoom) return;
    s.pinZoom = z;
    if (s.nameZoom != PinType.noName && s.nameZoom < z) s.nameZoom = z;
    notifyListeners();
  }

  void stepName(String id, int delta) {
    final s = of(id);
    if (s.nameZoom == PinType.noName) return;
    final z = (s.nameZoom + delta).clamp(s.pinZoom, pinZoomMax);
    if (z == s.nameZoom) return;
    s.nameZoom = z;
    notifyListeners();
  }

  /// Every listed pin (and its name) appears [delta] levels earlier / later.
  void shiftAll(Iterable<String> ids, int delta) {
    var changed = false;
    for (final id in ids) {
      final s = of(id);
      final p = (s.pinZoom + delta).clamp(pinZoomMin, pinZoomMax);
      if (p != s.pinZoom) {
        s.pinZoom = p;
        changed = true;
      }
      if (s.nameZoom != PinType.noName) {
        final n = (s.nameZoom + delta).clamp(s.pinZoom, pinZoomMax);
        if (n != s.nameZoom) {
          s.nameZoom = n;
          changed = true;
        }
      }
    }
    if (changed) notifyListeners();
  }

  void setCategoryOn(String category, bool on) =>
      setAllOn(typesOf(category).map((t) => t.id), on);

  void shiftCategory(String category, int delta) =>
      shiftAll(typesOf(category).map((t) => t.id), delta);
}
