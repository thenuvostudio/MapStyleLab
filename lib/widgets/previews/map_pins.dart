import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../data/pins.dart';
import 'map_draw.dart';

/// One pin on the overview map: a pin type (see data/pins.dart) at a place,
/// with a name. Its icon and name are drawn at a fixed size on screen, like
/// a real map, and each is shown only from the zoom level set for its type
/// on the Pins cards.
class MapPin {
  MapPin(this.typeId, this.at, this.name)
      : category = pinTypes.firstWhere((t) => t.id == typeId).category {
    final colorId =
        pinCategories.firstWhere((c) => c.id == category).colorId;
    icon = _icon(this, colorId);
    label = _name(this, colorId);
  }

  final String typeId;
  final String category;
  final Offset at;
  final String name;

  late final Feature icon;
  late final Feature label;
}

/// Room around a pin in map units, generous enough for the far-out zoom
/// levels where one pixel covers several map units.
Rect _bounds(Offset at) => Rect.fromCenter(center: at, width: 900, height: 500);

const double _iconPx = 7;
const double _namePx = 10.5;

Feature _icon(MapPin pin, String colorId) {
  final marker = pin.category == markersCategory;
  final initial = pin.name.isEmpty ? '' : pin.name.characters.first;
  return Feature({colorId.split('.').last}, (canvas, ctx) {
    final u = ctx.unitsPerPx;
    final color = ctx.c(colorId);
    final white = Paint()..color = const Color(0xFFFFFFFF);
    final shadow = Paint()
      ..color = const Color(0x5528190F)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, 1.5 * u);
    if (marker) {
      // teardrop standing on its point
      final s = 1.25 * u;
      final p = Path()
        ..moveTo(pin.at.dx, pin.at.dy)
        ..relativeCubicTo(-7 * s, -9 * s, -9 * s, -14 * s, -9 * s, -18 * s)
        ..relativeArcToPoint(Offset(18 * s, 0), radius: Radius.circular(9 * s))
        ..relativeCubicTo(0, 4 * s, -2 * s, 9 * s, -9 * s, 18 * s)
        ..close();
      canvas.drawPath(p.shift(Offset(0, u)), shadow);
      canvas.drawPath(p, Paint()..color = color);
      canvas.drawPath(
          p,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.5 * u
            ..color = const Color(0xFFFFFFFF));
      canvas.drawCircle(pin.at.translate(0, -18 * s), 3 * s, white);
      return;
    }
    final r = _iconPx * u;
    canvas.drawCircle(pin.at.translate(0, u), r, shadow);
    canvas.drawCircle(pin.at, r + 1.2 * u, white);
    canvas.drawCircle(pin.at, r, Paint()..color = color);
    final tp = TextPainter(
      text: TextSpan(
        text: initial,
        style: TextStyle(
            fontSize: 8 * u,
            height: 1,
            fontWeight: FontWeight.w700,
            color: const Color(0xFFFFFFFF)),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, pin.at - Offset(tp.width / 2, tp.height / 2));
    tp.dispose();
  }, bounds: _bounds(pin.at));
}

Feature _name(MapPin pin, String colorId) {
  final below = pin.category == markersCategory ? 6.0 : 11.0;
  return Feature({colorId.split('.').last}, (canvas, ctx) {
    final u = ctx.unitsPerPx;
    TextPainter build(Paint? fg, Color? color) => TextPainter(
          text: TextSpan(
            text: pin.name,
            style: TextStyle(
              fontSize: _namePx * u,
              height: 1.2,
              fontWeight: FontWeight.w600,
              color: color,
              foreground: fg,
            ),
          ),
          textDirection: TextDirection.ltr,
          maxLines: 1,
        )..layout();
    final halo = build(
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = math.max(2.6 * u, 0.01)
          ..color = const Color(0xFFFFFFFF),
        null);
    final fill = build(null, ctx.c(colorId));
    final at = pin.at + Offset(-fill.width / 2, below * u);
    halo.paint(canvas, at);
    fill.paint(canvas, at);
    halo.dispose();
    fill.dispose();
  }, bounds: _bounds(pin.at));
}

/// A place name drawn at a fixed size on screen, between [minLevel] and
/// [maxLevel] (inclusive).
Feature screenLabel(Offset at, String text, String colorId,
    {double px = 13,
    FontWeight weight = FontWeight.w700,
    double spacing = 0,
    int minLevel = 0,
    int maxLevel = 99}) {
  return Feature(const {}, (canvas, ctx) {
    if (ctx.level < minLevel || ctx.level > maxLevel) return;
    final u = ctx.unitsPerPx;
    TextPainter build(Paint? fg, Color? color) => TextPainter(
          text: TextSpan(
            text: text,
            style: TextStyle(
              fontSize: px * u,
              height: 1.2,
              fontWeight: weight,
              letterSpacing: spacing * u,
              color: color,
              foreground: fg,
            ),
          ),
          textDirection: TextDirection.ltr,
          maxLines: 1,
        )..layout();
    final halo = build(
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = 3 * u
          ..color = const Color(0xFFFFFFFF),
        null);
    final fill = build(null, ctx.c(colorId));
    final o = at - Offset(fill.width / 2, fill.height / 2);
    halo.paint(canvas, o);
    fill.paint(canvas, o);
    halo.dispose();
    fill.dispose();
  }, bounds: Rect.fromCenter(center: at, width: 2400, height: 600));
}
