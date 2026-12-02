import 'package:material_ui/material_ui.dart';
import 'package:path_drawing/path_drawing.dart';

import '../theme/tokens.dart';

/// Stroke icons on a 24 x 24 grid (SVG path data).
abstract final class IconPaths {
  static const hamburger = ['M4 6H20', 'M4 12H20', 'M4 18H20'];
  static const chevronLeft = ['M15 4L7 12L15 20'];
  static const chevronRight = ['M9 4L17 12L9 20'];
  static const brush = [
    'M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 '
        '0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z',
    'M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7',
    'M14.5 17.5 4.5 15',
  ];
  static const import = [
    'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
    'M17 8L12 3L7 8',
    'M12 3V15',
  ];
  static const save = [
    'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
    'M7 10L12 15L17 10',
    'M12 15V3',
  ];
  static const reset = ['M3 12a9 9 0 1 0 3-6.7', 'M3 4V10H9'];
  static const plus = ['M12 5V19', 'M5 12H19'];
  static const minus = ['M5 12H19'];
  static const close = ['M6 6L18 18', 'M18 6L6 18'];

  /// Advanced settings.
  static const sliders = [
    'M4 6H13', 'M19 6H20', 'M4 12H7', 'M13 12H20', 'M4 18H15', 'M21 18H20',
    'M14 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M8 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M16 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  ];
  static const eye = [
    'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z',
    'M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  ];
  static const eyeOff = [
    'M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.9 3.8',
    'M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6',
    'M9.9 9.9a3 3 0 0 0 4.2 4.2',
    'M3 3L21 21',
  ];
}

final Map<String, Path> _iconPathCache = {};

class FlatIconPainter extends CustomPainter {
  FlatIconPainter({
    required this.paths,
    required this.color,
    required this.strokeWidth,
    this.shadow = true,
    this.glow = 0,
  });

  final List<String> paths;
  final Color color;
  final double strokeWidth;
  final bool shadow;

  /// 0–1: strength of the soft white hover glow.
  final double glow;

  @override
  void paint(Canvas canvas, Size size) {
    final scale = size.shortestSide / 24;
    canvas.save();
    canvas.scale(scale);
    final parsed = [
      for (final d in paths)
        _iconPathCache.putIfAbsent(d, () => parseSvgPathData(d))
    ];
    Paint stroke(Color c) => Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = c;

    if (shadow) {
      // drop-shadow(0 2px 6px rgba(40,25,15,.35))
      final p = stroke(Tokens.iconShadow)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, 3 / scale);
      canvas.save();
      canvas.translate(0, 2 / scale);
      for (final path in parsed) {
        canvas.drawPath(path, p);
      }
      canvas.restore();
    }
    if (glow > 0) {
      // drop-shadow(0 0 8px rgba(255,250,240,.55))
      final p = stroke(Tokens.cream(0.55 * glow.clamp(0, 1)))
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, 4 / scale);
      for (final path in parsed) {
        canvas.drawPath(path, p);
      }
    }
    final p = stroke(color);
    for (final path in parsed) {
      canvas.drawPath(path, p);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(FlatIconPainter old) =>
      old.color != color ||
      old.glow != glow ||
      old.strokeWidth != strokeWidth ||
      old.paths != paths ||
      old.shadow != shadow;
}

/// Flat, chunky icon button: no border or background; brightens to white with
/// a soft glow on hover (desktop) and shrinks slightly while pressed.
class FlatIconButton extends StatefulWidget {
  const FlatIconButton({
    super.key,
    required this.paths,
    required this.onPressed,
    required this.semanticLabel,
    this.iconSize = 30,
    this.width = 48,
    this.height = 48,
    this.strokeWidth = 3.2,
    this.highlighted = false,
  });

  /// Shows the hover look even when the pointer is not on the button.
  final bool highlighted;

  final List<String> paths;
  final VoidCallback onPressed;
  final String semanticLabel;
  final double iconSize;
  final double width;
  final double height;
  final double strokeWidth;

  @override
  State<FlatIconButton> createState() => _FlatIconButtonState();
}

class _FlatIconButtonState extends State<FlatIconButton> {
  bool _hover = false;
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: widget.semanticLabel,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hover = true),
        onExit: (_) => setState(() => _hover = false),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onPressed,
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          child: SizedBox(
            width: widget.width,
            height: widget.height,
            child: Center(
              child: AnimatedScale(
                scale: _pressed ? 0.9 : 1,
                duration: const Duration(milliseconds: 100),
                child: TweenAnimationBuilder<double>(
                  tween: Tween(end: _hover || widget.highlighted ? 1 : 0),
                  duration: const Duration(milliseconds: 200),
                  builder: (context, t, _) => CustomPaint(
                    size: Size.square(widget.iconSize),
                    painter: FlatIconPainter(
                      paths: widget.paths,
                      color: Color.lerp(Tokens.icon, Tokens.iconHover, t)!,
                      strokeWidth: widget.strokeWidth,
                      glow: t,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
