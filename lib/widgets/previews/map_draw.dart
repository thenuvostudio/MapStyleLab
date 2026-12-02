import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:path_drawing/path_drawing.dart';

import '../../theme/tokens.dart';

/// Resolves a colour key to the current colour.
typedef ColorResolver = Color Function(String key);

class DrawCtx {
  const DrawCtx(this.resolve,
      {this.roadScale = 1, this.unitsPerPx = 1, this.level = 16});
  final ColorResolver resolve;

  /// Map units per screen pixel, so features can keep a minimum on-screen
  /// size (road widths, pins, names) while the map zooms.
  final double unitsPerPx;

  /// The overview map's zoom level; features can hide below a level.
  final int level;

  /// Width factor for roads (0.55 in the Low zoom variant).
  final double roadScale;

  /// [src] is either a fixed [Color] or a colour key.
  Color c(Object src) => src is Color ? src : resolve(src as String);
}

/// One drawable map feature. [keys] are the colour settings it shows; a
/// feature without keys is decoration and is never dimmed.
class Feature {
  const Feature(this.keys, this.paint, {this.bounds});
  final Set<String> keys;

  /// Where the feature draws, in map units; when set, the painter skips the
  /// feature while it is off screen.
  final Rect? bounds;
  final void Function(Canvas canvas, DrawCtx ctx) paint;
}

const white = Color(0xFFFFFFFF);

/// Minimum on-screen width of each road class, so the road network stays
/// visible when zoomed out (bigger roads stay thicker).
const Map<String, double> roadMinPx = {
  'motorway': 3.4,
  'trunk': 3.0,
  'primary': 2.6,
  'secondary': 2.2,
  'tertiary': 1.8,
  'residential': 1.1,
  'service': 0.9,
  'pedestrian': 0.9,
};


/// `k('a b')` → {'a', 'b'}
Set<String> k(String keys) =>
    keys.isEmpty ? const {} : keys.split(' ').toSet();

final Map<String, Path> _pathCache = {};
final Map<String, Path> _dashCache = {};

Path svgPath(String d) => _pathCache.putIfAbsent(d, () => parseSvgPathData(d));

Path _dashed(String cacheKey, Path path, List<double> dash) =>
    _dashCache.putIfAbsent(
      '$cacheKey|${dash.join(',')}',
      () => dashPath(path, dashArray: CircularIntervalList<double>(dash)),
    );

Path rectPath(double x, double y, double w, double h, [double rx = 0]) {
  final rect = Rect.fromLTWH(x, y, w, h);
  return rx > 0
      ? (Path()..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(rx))))
      : (Path()..addRect(rect));
}

Path circlePath(double cx, double cy, double r) =>
    Path()..addOval(Rect.fromCircle(center: Offset(cx, cy), radius: r));

int _anon = 0;

/// Draws [path] with an optional fill and stroke.
Feature shapePath(
  Set<String> keys,
  Path path, {
  Object? fill,
  Object? stroke,
  double strokeWidth = 1,
  List<double>? dash,
  bool round = false,
  bool roundJoin = false,
  double opacity = 1,
  bool scaleWidth = false,
  double extraWidth = 0,
  String? cacheKey,
  double minPx = 0,
  int minLevel = 0,
}) {
  final id = cacheKey ?? 'anon${_anon++}';
  return Feature(keys, (canvas, ctx) {
    if (ctx.level < minLevel) return;
    Color col(Object src) {
      final c = ctx.c(src);
      return opacity >= 1 ? c : c.withValues(alpha: c.a * opacity);
    }

    if (fill != null) {
      canvas.drawPath(
          path,
          Paint()
            ..style = PaintingStyle.fill
            ..isAntiAlias = true
            ..color = col(fill));
    }
    if (stroke != null) {
      final width = math.max(
          strokeWidth * (scaleWidth ? ctx.roadScale : 1) + extraWidth,
          minPx * ctx.unitsPerPx);
      canvas.drawPath(
          dash == null ? path : _dashed(id, path, dash),
          Paint()
            ..style = PaintingStyle.stroke
            ..isAntiAlias = true
            ..strokeWidth = width
            ..strokeCap = round ? StrokeCap.round : StrokeCap.butt
            ..strokeJoin = round || roundJoin ? StrokeJoin.round : StrokeJoin.miter
            ..color = col(stroke));
    }
  });
}

/// Same as [shapePath], from SVG path data.
Feature shape(
  Set<String> keys,
  String d, {
  Object? fill,
  Object? stroke,
  double strokeWidth = 1,
  List<double>? dash,
  bool round = false,
  bool roundJoin = false,
  double opacity = 1,
  bool scaleWidth = false,
  double extraWidth = 0,
  double minPx = 0,
  int minLevel = 0,
}) =>
    shapePath(keys, svgPath(d),
        minPx: minPx,
        minLevel: minLevel,
        fill: fill,
        stroke: stroke,
        strokeWidth: strokeWidth,
        dash: dash,
        round: round,
        roundJoin: roundJoin,
        opacity: opacity,
        scaleWidth: scaleWidth,
        extraWidth: extraWidth,
        cacheKey: d);

/// Text centred on [x] with its baseline at [y], with an optional halo.
Feature label(
  Set<String> keys,
  double x,
  double y,
  String text,
  double size,
  Object fill, {
  Object? halo = white,
  FontWeight weight = FontWeight.w400,
  bool italic = false,
  double spacing = 0,
  double? haloWidth,
  double rotate = 0,
  double opacity = 1,
}) {
  return Feature(keys, (canvas, ctx) {
    TextPainter build(Paint? foreground, Color? color) => TextPainter(
          text: TextSpan(
            text: text,
            style: TextStyle(
              fontSize: size,
              height: 1.2,
              fontWeight: weight,
              fontStyle: italic ? FontStyle.italic : FontStyle.normal,
              letterSpacing: spacing,
              color: color,
              foreground: foreground,
            ),
          ),
          textDirection: TextDirection.ltr,
          maxLines: 1,
        )..layout();

    final fillColor = ctx.c(fill);
    final fillTp = build(
        null,
        opacity >= 1
            ? fillColor
            : fillColor.withValues(alpha: fillColor.a * opacity));
    final baseline =
        fillTp.computeDistanceToActualBaseline(TextBaseline.alphabetic);
    // letter-spacing adds a trailing gap; ignore it when centring
    final offset = Offset(x - (fillTp.width - spacing) / 2, y - baseline);

    canvas.save();
    if (rotate != 0) {
      canvas.translate(x, y);
      canvas.rotate(rotate * math.pi / 180);
      canvas.translate(-x, -y);
    }
    if (halo != null) {
      final haloTp = build(
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeJoin = StrokeJoin.round
            ..strokeWidth = haloWidth ?? math.max(2.5, size / 5)
            ..color = ctx.c(halo),
          null);
      haloTp.paint(canvas, offset);
      haloTp.dispose();
    }
    fillTp.paint(canvas, offset);
    fillTp.dispose();
    canvas.restore();
  });
}

/// Road with a fixed casing and a fixed fill (decoration).
List<Feature> fixedRoad(String d, double w,
        {Color fill = white, Color casing = const Color(0xFFC9BFB2)}) =>
    [
      shape(const {}, d, stroke: casing, strokeWidth: w + 2, round: true),
      shape(const {}, d, stroke: fill, strokeWidth: w, round: true),
    ];

/// Paints a list of features into [viewBox], fitted ("contain") and centred
/// in the widget. The background colour fills whatever the drawing leaves.
class MapPainter extends CustomPainter {
  MapPainter({
    required this.features,
    required this.resolve,
    required this.revision,
    this.viewBox = const Rect.fromLTWH(0, 0, 300, 300),
    this.highlight,
    this.roadScale = 1,
    this.background = Tokens.mapLand,
    this.level = 16,
  });

  /// Zoom level shown (overview map), passed on to the features.
  final int level;

  final List<Feature> features;
  final ColorResolver resolve;

  /// Changes whenever any colour changes.
  final int revision;
  final Rect viewBox;

  /// When set, features that do not show this key are dimmed to 18 %.
  final String? highlight;
  final double roadScale;
  final Color background;

  static const dimOpacity = 0.18;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, Paint()..color = background);

    final s = math.min(size.width / viewBox.width, size.height / viewBox.height);
    canvas.translate(
      (size.width - viewBox.width * s) / 2 - viewBox.left * s,
      (size.height - viewBox.height * s) / 2 - viewBox.top * s,
    );
    canvas.scale(s);

    final ctx =
        DrawCtx(resolve, roadScale: roadScale, unitsPerPx: 1 / s, level: level);
    // the part of the map on screen, for skipping off-screen features
    final w = size.width / s, h = size.height / s;
    final visible = Rect.fromLTWH(viewBox.left - (w - viewBox.width) / 2,
        viewBox.top - (h - viewBox.height) / 2, w, h);
    final dimPaint = Paint()
      ..color = const Color(0xFF000000).withValues(alpha: dimOpacity);
    for (final f in features) {
      final b = f.bounds;
      if (b != null && !b.overlaps(visible)) continue;
      final dim =
          highlight != null && f.keys.isNotEmpty && !f.keys.contains(highlight);
      if (dim) {
        canvas.saveLayer(null, dimPaint);
        f.paint(canvas, ctx);
        canvas.restore();
      } else {
        f.paint(canvas, ctx);
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(MapPainter old) =>
      old.revision != revision ||
      old.viewBox != viewBox ||
      old.highlight != highlight ||
      old.roadScale != roadScale ||
      old.features != features ||
      old.background != background ||
      old.level != level;
}
