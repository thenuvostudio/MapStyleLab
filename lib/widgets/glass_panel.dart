import 'dart:ui';

import 'package:flutter/widgets.dart';

import '../theme/tokens.dart';

/// A drop shadow that is only painted outside the panel (like CSS
/// `box-shadow`), so it never darkens a translucent panel from behind.
class OuterShadow {
  const OuterShadow({
    required this.color,
    required this.offset,
    required this.blur,
    this.spread = 0,
  });

  final Color color;
  final Offset offset;
  final double blur;
  final double spread;

  /// 0 20px 50px rgba(50,30,15,.35)
  static const panel = OuterShadow(
      color: Tokens.panelShadow, offset: Offset(0, 20), blur: 50);

  /// Below only, so it does not darken the narrow gaps beside the overview:
  /// 0 26px 40px -22px rgba(50,30,15,.45)
  static const overview = OuterShadow(
      color: Tokens.overviewShadow,
      offset: Offset(0, 26),
      blur: 40,
      spread: -22);
}

class _OuterShadowPainter extends CustomPainter {
  const _OuterShadowPainter(this.shadow, this.radius);
  final OuterShadow shadow;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(
        Offset.zero & size, Radius.circular(radius));
    final reach = shadow.blur * 2 + shadow.offset.distance + 8;
    canvas.save();
    canvas.clipPath(Path.combine(
      PathOperation.difference,
      Path()..addRect((Offset.zero & size).inflate(reach)),
      Path()..addRRect(box),
    ));
    final cast = box.inflate(shadow.spread).shift(shadow.offset);
    if (cast.width > 0 && cast.height > 0) {
      canvas.drawRRect(
        cast,
        Paint()
          ..color = shadow.color
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, shadow.blur / 2),
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_OuterShadowPainter old) =>
      old.shadow != shadow || old.radius != radius;
}

/// Frosted-glass panel: tinted gradient, light border, inner top highlight
/// and an optional drop shadow and live background blur.
///
/// ASSUMPTION: cylinder panels pass `blurSigma: 0`. They only ever sit on the
/// (already soft) page background, where a live blur is invisible but costly;
/// the spec's performance note suggests avoiding per-panel live blurs.
class GlassPanel extends StatelessWidget {
  const GlassPanel({
    super.key,
    required this.child,
    required this.radius,
    this.tint,
    this.gradient,
    this.color,
    this.shadow,
    this.blurSigma = 0,
    this.border = true,
  });

  final Widget child;
  final double radius;

  /// RGB tint, used at 55 % → 22 % alpha in a 150° gradient.
  final Color? tint;

  /// Overrides the tint gradient.
  final Gradient? gradient;

  /// Solid fill (overrides tint and gradient).
  final Color? color;
  final OuterShadow? shadow;
  final double blurSigma;
  final bool border;

  @override
  Widget build(BuildContext context) {
    final t = tint ?? const Color(0xFFFFFAF0);
    final fill = gradient ??
        LinearGradient(
          // 150°: from the top-left towards the bottom-right, steeper than 135°
          begin: const Alignment(-0.5, -1),
          end: const Alignment(0.5, 1),
          colors: [t.withValues(alpha: 0.55), t.withValues(alpha: 0.22)],
        );
    final borderRadius = BorderRadius.circular(radius);

    Widget content = DecoratedBox(
      decoration: color != null
          ? BoxDecoration(color: color)
          : BoxDecoration(gradient: fill),
      child: child,
    );
    if (blurSigma > 0) {
      content = BackdropFilter(
        filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
        child: content,
      );
    }

    Widget panel = ClipRRect(borderRadius: borderRadius, child: content);
    if (border) {
      panel = DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          borderRadius: borderRadius,
          border: Border.all(color: Tokens.cream(0.45)),
          // light inner highlight along the top edge
          gradient: const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0x33FFFFFF), Color(0x00FFFFFF)],
            stops: [0, 0.012],
          ),
        ),
        child: panel,
      );
    }
    if (shadow != null) {
      panel = CustomPaint(
        painter: _OuterShadowPainter(shadow!, radius),
        child: panel,
      );
    }
    return panel;
  }
}
