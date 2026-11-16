import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';
import 'flat_icon.dart';

/// "Osm Editor" in the flat icon style. On hover the title brightens and a
/// brush icon springs out from behind the end of "Editor".
///
/// ASSUMPTION (spec open question 2): clicking the brush opens the Tools
/// dialog, the same as the hamburger.
class AppTitle extends StatefulWidget {
  const AppTitle({super.key, required this.fontSize, required this.onBrush});
  final double fontSize;
  final VoidCallback onBrush;

  @override
  State<AppTitle> createState() => _AppTitleState();
}

class _AppTitleState extends State<AppTitle> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) {
    return MouseRegion(
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          // the brush sits behind the title text
          Positioned(
            right: 8,
            top: 0,
            bottom: 0,
            child: Center(child: _brush()),
          ),
          Padding(
            // 26 px brush overlapping the text by 9 px, plus 8 px that keeps
            // the hover alive while moving onto the brush
            padding: const EdgeInsets.only(right: 26 - 9 + 8),
            child: TweenAnimationBuilder<double>(
              tween: Tween(end: _hover ? 1 : 0),
              duration: const Duration(milliseconds: 200),
              builder: (context, t, _) => Text(
                'Osm Editor',
                key: const ValueKey('app-title'),
                style: TextStyle(
                  fontSize: widget.fontSize,
                  height: 1.4,
                  fontWeight: FontWeight.w800,
                  letterSpacing: widget.fontSize * 0.05,
                  color: Color.lerp(Tokens.icon, Tokens.iconHover, t),
                  shadows: [
                    if (t > 0)
                      Shadow(color: Tokens.cream(0.55 * t), blurRadius: 8),
                    const Shadow(
                        color: Tokens.iconShadow,
                        offset: Offset(0, 2),
                        blurRadius: 6),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _brush() {
    return IgnorePointer(
      ignoring: !_hover,
      child: AnimatedOpacity(
        opacity: _hover ? 1 : 0,
        duration: const Duration(milliseconds: 200),
        child: TweenAnimationBuilder<double>(
          tween: Tween(end: _hover ? 1 : 0),
          duration: const Duration(milliseconds: 350),
          curve: const Cubic(0.3, 1.6, 0.5, 1), // slight overshoot
          builder: (context, t, child) => Transform(
            // from translate(-10, 4) rotate(-25°) scale(.6)
            // to   translate(0, -6)  rotate(12°)  scale(1)
            transform: Matrix4.identity()
              ..translateByDouble(-10 + 10 * t, 4 - 10 * t, 0, 1)
              ..rotateZ((-25 + 37 * t) * math.pi / 180)
              ..scaleByDouble(0.6 + 0.4 * t, 0.6 + 0.4 * t, 1, 1),
            alignment: const Alignment(-0.6, 0.6), // origin 20 % 80 %
            child: child,
          ),
          child: FlatIconButton(
            key: const ValueKey('brush-button'),
            paths: IconPaths.brush,
            semanticLabel: 'Edit style',
            iconSize: 19,
            width: 26,
            height: 26,
            strokeWidth: 2.4,
            highlighted: _hover,
            onPressed: widget.onBrush,
          ),
        ),
      ),
    );
  }
}
