import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../theme/tokens.dart';

/// Earthy page background: a 135° gradient from umber to moss, overlaid with
/// soft radial blobs.
class EarthBackground extends StatelessWidget {
  const EarthBackground({super.key});

  @override
  Widget build(BuildContext context) => const RepaintBoundary(
        child: CustomPaint(painter: _BackgroundPainter(), size: Size.infinite),
      );
}

class _BackgroundPainter extends CustomPainter {
  const _BackgroundPainter();

  // (x, y, colour, fade-out stop), painted bottom to top
  static const _blobs = <(double, double, Color, double)>[
    (0.50, 0.50, Tokens.warmBrown, 0.60),
    (0.25, 0.85, Tokens.clay, 0.36),
    (0.75, 0.80, Tokens.olive, 0.40),
    (0.82, 0.18, Tokens.sand, 0.34),
    (0.18, 0.22, Tokens.terracotta, 0.38),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Tokens.umber, Tokens.moss],
        ).createShader(rect),
    );
    for (final (fx, fy, color, stop) in _blobs) {
      final center = Offset(size.width * fx, size.height * fy);
      // CSS "circle at x y": the radius reaches the farthest corner
      final far = [
        rect.topLeft,
        rect.topRight,
        rect.bottomLeft,
        rect.bottomRight
      ].map((c) => (c - center).distance).reduce(math.max);
      final radius = far * stop;
      if (radius <= 0) continue;
      canvas.drawRect(
        rect,
        Paint()
          ..shader = RadialGradient(
            colors: [color, color.withValues(alpha: 0)],
          ).createShader(Rect.fromCircle(center: center, radius: radius)),
      );
    }
  }

  @override
  bool shouldRepaint(_BackgroundPainter oldDelegate) => false;
}
