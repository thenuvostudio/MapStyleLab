import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// Geometry of the panel cylinder (spec section 4).
class CylinderGeometry {
  const CylinderGeometry({
    required this.count,
    required this.faceWidth,
    required this.perspective,
  });

  final int count;
  final double faceWidth;
  final double perspective;

  double get stepDeg => 360 / count;
  double get stepRad => 2 * math.pi / count;

  /// R = (w / 2) / tan(π / N) + 0.05·w (the extra 5 % is the neighbour gap).
  double get radius =>
      (faceWidth / 2) / math.tan(math.pi / count) + 0.05 * faceWidth;

  /// Transform of the panel that is [rel] steps away from the front
  /// (positive = to the right), relative to the front panel's centre:
  /// perspective · translateZ(-R) · rotateY(rel·step) · translateZ(R).
  Matrix4 faceMatrix(double rel) {
    final a = rel * stepRad;
    final c = math.cos(a), s = math.sin(a);
    final r = radius, p = perspective;
    final z = r * c - r; // depth of the panel centre (0 at the front)
    return Matrix4(
      c, 0, -s, s / p, //
      0, 1, 0, 0, //
      s, 0, c, -c / p, //
      r * s, 0, z, 1 - z / p, //
    );
  }

  /// Horizontal screen offset of a panel's centre from the front centre.
  double projectedCenterX(double rel) {
    final m = faceMatrix(rel);
    return m.storage[12] / m.storage[15];
  }

  /// Wraps a panel offset into [-count / 2, count / 2).
  static double wrap(double rel, int count) {
    var v = rel % count;
    if (v >= count / 2) v -= count;
    return v;
  }
}

/// Rotation state: an unbounded index (so the cylinder loops forever) plus
/// the live, animated position in panel steps.
class CylinderController extends ChangeNotifier {
  CylinderController({required TickerProvider vsync, required int count})
      // ignore: prefer_initializing_formals
      : _count = count,
        _anim = AnimationController.unbounded(vsync: vsync) {
    _anim.addListener(notifyListeners);
    _anim.addStatusListener((_) => notifyListeners());
  }

  final AnimationController _anim;
  int _count;
  int _index = 0;
  bool _dragging = false;

  int get count => _count;

  /// Unbounded target index.
  int get index => _index;

  /// Live position in panel steps (equals [index] at rest).
  double get position => _anim.value;

  bool get dragging => _dragging;

  /// True while the cylinder is turning (drag or snap animation).
  bool get moving => _dragging || _anim.isAnimating;

  /// The front panel at rest, 0 … count - 1.
  int get current => ((_index % _count) + _count) % _count;

  /// The panel nearest to the front right now.
  int get front => ((position.round() % _count) + _count) % _count;

  void go(int delta) {
    _index += delta;
    _snap();
  }

  /// Moves to [panel] without animating (load, resize, layout switch).
  void jumpTo(int panel, {int? count}) {
    _anim.stop();
    if (count != null) _count = count;
    _index = panel;
    _dragging = false;
    _anim.value = panel.toDouble();
    notifyListeners();
  }

  void dragStart() {
    _anim.stop();
    _dragging = true;
    notifyListeners();
  }

  /// [dx] is the total horizontal drag distance; degrees per px is
  /// step / (0.9 · panel width), i.e. 0.9 panel widths turn one step.
  void dragUpdate(double dx, double faceWidth) {
    if (!_dragging || faceWidth <= 0) return;
    _anim.value = _index - dx / (0.9 * faceWidth);
  }

  /// Snaps to the nearest panel; a flick faster than 0.3 px/ms that would
  /// otherwise stay moves one panel in the flick direction.
  void dragEnd(double velocityPxPerMs) {
    if (!_dragging) return;
    _dragging = false;
    var moved = (position - _index).round();
    if (moved == 0 && velocityPxPerMs.abs() > 0.3) {
      moved = velocityPxPerMs < 0 ? 1 : -1;
    }
    _index += moved;
    _snap();
  }

  void dragCancel() {
    if (!_dragging) return;
    _dragging = false;
    _snap();
  }

  void _snap() {
    _anim.animateTo(_index.toDouble(),
        duration: Tokens.snapDuration, curve: Tokens.snapCurve);
    notifyListeners();
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }
}

/// Paints the panels around the cylinder, back to front.
class CylinderView extends StatelessWidget {
  const CylinderView({
    super.key,
    required this.controller,
    required this.faces,
    required this.faceRect,
    required this.perspective,
    this.hideLeftAtRest = false,
    this.mirror = false,
    this.mirrorOpacity = 0.6,
  });

  final CylinderController controller;
  final List<Widget> faces;

  /// Where the front panel sits (also the perspective origin).
  final Rect faceRect;
  final double perspective;

  /// Desktop: panels on the left half sit under the overview and are only
  /// shown while the cylinder turns.
  final bool hideLeftAtRest;

  /// The desktop left-peek copy: display only, left half only.
  final bool mirror;
  final double mirrorOpacity;

  /// Panels further than this many steps from the front are not built.
  static const double buildRange = 3.6;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) {
        final n = faces.length;
        final geo = CylinderGeometry(
            count: n, faceWidth: faceRect.width, perspective: perspective);
        final pos = controller.position;
        final front = controller.front;

        final visible = <(int, double)>[];
        for (var i = 0; i < n; i++) {
          final rel = CylinderGeometry.wrap(i - pos, n);
          if (rel.abs() > buildRange) continue;
          if (mirror && rel > 0.6) continue;
          if (hideLeftAtRest && !controller.moving && rel < -0.5) continue;
          visible.add((i, rel));
        }
        // Flutter does not depth-sort: paint the farthest panels first
        visible.sort((a, b) => b.$2.abs().compareTo(a.$2.abs()));

        return Stack(
          clipBehavior: Clip.none,
          children: [
            for (final (i, rel) in visible)
              Positioned.fromRect(
                key: ValueKey<int>(i),
                rect: faceRect,
                child: Transform(
                  transform: geo.faceMatrix(rel),
                  alignment: Alignment.center,
                  child: Opacity(
                    // non-front panels at 60 %
                    opacity: mirror
                        ? mirrorOpacity
                        : 1 - 0.4 * math.min(rel.abs(), 1.0),
                    child: IgnorePointer(
                      // only the front panel is interactive and focusable
                      ignoring: mirror || i != front,
                      child: ExcludeFocus(
                        excluding: mirror || i != front,
                        child: faces[i],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// Horizontal drag / swipe that turns the cylinder. Vertical drags are left
/// to the panel's settings list.
class CylinderGestures extends StatefulWidget {
  const CylinderGestures({
    super.key,
    required this.controller,
    required this.faceWidth,
    required this.child,
  });

  final CylinderController controller;
  final double faceWidth;
  final Widget child;

  @override
  State<CylinderGestures> createState() => _CylinderGesturesState();
}

class _CylinderGesturesState extends State<CylinderGestures> {
  int _pointers = 0;
  double _dx = 0;
  bool _cancelled = false;

  void _pointerGone() => _pointers = math.max(0, _pointers - 1);

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    return Listener(
      onPointerDown: (_) => _pointers++,
      onPointerUp: (_) => _pointerGone(),
      onPointerCancel: (_) => _pointerGone(),
      child: AnimatedBuilder(
        animation: c,
        builder: (context, child) => MouseRegion(
          cursor:
              c.dragging ? SystemMouseCursors.grabbing : SystemMouseCursors.grab,
          child: child,
        ),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onHorizontalDragStart: (_) {
            _dx = 0;
            _cancelled = false;
            c.dragStart();
          },
          onHorizontalDragUpdate: (d) {
            if (_cancelled) return;
            if (_pointers > 1) {
              // a second finger means a pinch (overview map), not a swipe
              _cancelled = true;
              c.dragCancel();
              return;
            }
            _dx += d.primaryDelta ?? 0;
            c.dragUpdate(_dx, widget.faceWidth);
          },
          onHorizontalDragEnd: (d) {
            if (_cancelled) return;
            c.dragEnd((d.primaryVelocity ?? 0) / 1000);
          },
          onHorizontalDragCancel: c.dragCancel,
          child: widget.child,
        ),
      ),
    );
  }
}

/// Wrap a control with this so a horizontal drag that starts on it never
/// turns the cylinder.
class NoCylinderDrag extends StatelessWidget {
  const NoCylinderDrag({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => GestureDetector(
        onHorizontalDragStart: (_) {},
        onHorizontalDragUpdate: (_) {},
        onHorizontalDragEnd: (_) {},
        child: child,
      );
}
