import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';
import 'cylinder.dart';

/// One stop on the ruler.
class RulerStop {
  const RulerStop({required this.label, required this.count, required this.tint});
  final String label;

  /// Shown under the label while the ruler is hovered.
  final String count;

  /// Tint of the card; the ruler's backdrop takes the current card's tint.
  final Color tint;
}

/// Ruler along the bottom of the edit side, after the reveal app's ruler:
/// a tape of labelled ticks slides past a fixed, glowing needle. It follows
/// the cylinder and drives it: scroll (60 px a step), drag, or click a tick.
/// The stops do not loop.
class EditRuler extends StatefulWidget {
  const EditRuler({super.key, required this.controller, required this.stops});

  final CylinderController controller;
  final List<RulerStop> stops;

  static const double stopWidth = 150;
  static const double height = 120, openHeight = 150;
  static const double trackHeight = 100;

  @override
  State<EditRuler> createState() => _EditRulerState();
}

class _EditRulerState extends State<EditRuler> {
  bool _open = false;
  double _wheel = 0;
  double _drag = 0;

  int get _n => widget.stops.length;

  void _step(int d) {
    final c = widget.controller;
    final target = (c.index + d).clamp(0, _n - 1);
    c.goTo(target);
  }

  void _onSignal(PointerSignalEvent e) {
    if (e is! PointerScrollEvent) return;
    GestureBinding.instance.pointerSignalResolver.register(e, (event) {
      final s = (event as PointerScrollEvent).scrollDelta;
      _wheel += s.dy.abs() > s.dx.abs() ? s.dy : s.dx;
      while (_wheel.abs() >= 60) {
        final d = _wheel.sign.toInt();
        _step(d);
        _wheel -= 60 * d;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    return MouseRegion(
      cursor: SystemMouseCursors.resizeLeftRight,
      onEnter: (_) => setState(() => _open = true),
      onExit: (_) => setState(() => _open = false),
      child: Listener(
        onPointerSignal: _onSignal,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onHorizontalDragStart: (_) => _drag = 0,
          onHorizontalDragUpdate: (d) {
            _drag += d.primaryDelta ?? 0;
            const unit = EditRuler.stopWidth * 0.6;
            while (_drag.abs() >= unit) {
              final d = _drag > 0 ? -1 : 1;
              _step(d);
              _drag += d * unit;
            }
          },
          child: AnimatedContainer(
            key: const ValueKey('ruler'),
            duration: const Duration(milliseconds: 300),
            curve: Tokens.snapCurve,
            height: _open ? EditRuler.openHeight : EditRuler.height,
            child: AnimatedBuilder(
              animation: c,
              builder: (context, _) => _tape(context),
            ),
          ),
        ),
      ),
    );
  }

  Widget _tape(BuildContext context) {
    final c = widget.controller;
    final pos = c.position.clamp(0.0, (_n - 1).toDouble());
    final current = c.position.round().clamp(0, _n - 1);
    final tint = widget.stops[current].tint;
    return Stack(
      fit: StackFit.expand,
      clipBehavior: Clip.hardEdge,
      children: [
        // dark umber backdrop, fading upwards
        IgnorePointer(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.bottomCenter,
                end: Alignment.topCenter,
                colors: [
                  Color.fromRGBO(50, 30, 15, _open ? 0.9 : 0.82),
                  Color.fromRGBO(50, 30, 15, _open ? 0.72 : 0.62),
                  Color.fromRGBO(50, 30, 15, _open ? 0.32 : 0.28),
                  const Color.fromRGBO(50, 30, 15, 0),
                ],
                stops: const [0, 0.33, 0.64, 1],
              ),
            ),
          ),
        ),
        // the current card's tint
        IgnorePointer(
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 300),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.bottomCenter,
                end: Alignment.topCenter,
                colors: [tint.withValues(alpha: 0.5), tint.withValues(alpha: 0)],
              ),
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          height: EditRuler.trackHeight,
          child: ShaderMask(
            blendMode: BlendMode.dstIn,
            shaderCallback: (r) => const LinearGradient(
              colors: [
                Color(0x00000000),
                Color(0xFF000000),
                Color(0xFF000000),
                Color(0x00000000)
              ],
              stops: [0, 0.08, 0.92, 1],
            ).createShader(r),
            child: LayoutBuilder(builder: (context, box) {
              final mid = box.maxWidth / 2;
              const w = EditRuler.stopWidth;
              return Stack(
                clipBehavior: Clip.none,
                children: [
                  for (var i = 0; i < _n; i++)
                    Positioned(
                      left: mid + (i - pos) * w - w / 2,
                      width: w,
                      top: 0,
                      bottom: 0,
                      child: _Tick(
                        key: ValueKey('ruler-tick-$i'),
                        stop: widget.stops[i],
                        current: i == current,
                        open: _open,
                        onTap: () => widget.controller.goTo(i),
                      ),
                    ),
                  // the needle
                  Positioned(
                    left: mid - 8,
                    width: 16,
                    bottom: 0,
                    height: 34,
                    child: const IgnorePointer(
                        child: CustomPaint(painter: _NeedlePainter())),
                  ),
                ],
              );
            }),
          ),
        ),
      ],
    );
  }
}

class _Tick extends StatelessWidget {
  const _Tick({
    super.key,
    required this.stop,
    required this.current,
    required this.open,
    required this.onTap,
  });

  final RulerStop stop;
  final bool current;
  final bool open;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: current,
      label: stop.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Stack(
          children: [
            // the tick line: 46 px, thicker on the current stop
            Positioned(
              bottom: 0,
              left: 0,
              right: 0,
              child: Center(
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: current ? 3 : 2,
                  height: 46,
                  color: Tokens.cream(current ? 1 : 0.85),
                ),
              ),
            ),
            // label + count, starting 4 px above the line
            Positioned(
              left: 8,
              right: 8,
              bottom: 50,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    stop.label.toUpperCase(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      letterSpacing: 1.5,
                      fontWeight: FontWeight.w700,
                      color: Tokens.fg.withValues(alpha: current ? 1 : 0.85),
                      shadows: current
                          ? [Shadow(color: Tokens.cream(0.55), blurRadius: 14)]
                          : null,
                    ),
                  ),
                  const SizedBox(height: 4),
                  AnimatedSize(
                    duration: const Duration(milliseconds: 200),
                    child: open
                        ? Text(
                            stop.count,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: 11,
                                color: Tokens.fg
                                    .withValues(alpha: current ? 0.95 : 0.5)),
                          )
                        : const SizedBox(width: double.infinity),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Fixed white needle with a soft glow and an upward arrowhead.
class _NeedlePainter extends CustomPainter {
  const _NeedlePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final line = Rect.fromLTWH(cx - 1, 0, 2, size.height);
    canvas.drawRect(
        line.inflate(3),
        Paint()
          ..color = const Color(0xCCFFFFFF)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6));
    canvas.drawRect(line, Paint()..color = const Color(0xFFFFFFFF));
    final head = Path()
      ..moveTo(cx - 7, size.height)
      ..lineTo(cx + 7, size.height)
      ..lineTo(cx, size.height - 7)
      ..close();
    canvas.drawPath(head, Paint()..color = const Color(0xFFFFFFFF));
  }

  @override
  bool shouldRepaint(_NeedlePainter oldDelegate) => false;
}
