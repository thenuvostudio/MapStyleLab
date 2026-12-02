import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart' show PaintingContextCallback;
import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// Geometry of the panel cylinder (spec section 4).
class CylinderGeometry {
  const CylinderGeometry({
    required this.count,
    required this.faceWidth,
    required this.perspective,
    this.fixedStepDeg,
  });

  final int count;
  final double faceWidth;
  final double perspective;

  /// Angle between neighbouring panels; by default the panels go all the
  /// way round (360 / count). The desktop edit side has only two panels and
  /// sets a fixed, narrower angle so they sit side by side on the surface.
  final double? fixedStepDeg;

  double get stepDeg => fixedStepDeg ?? 360 / count;
  double get stepRad => stepDeg * math.pi / 180;

  /// R = (w / 2) / tan(step / 2) + 0.05·w (the extra 5 % is the neighbour
  /// gap).
  double get radius =>
      (faceWidth / 2) / math.tan(stepRad / 2) + 0.05 * faceWidth;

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

  /// Turns to [panel] (0 … count - 1) without looping round.
  void goTo(int panel) {
    final target = panel.clamp(0, _count - 1);
    if (target == _index && !_anim.isAnimating) return;
    _index = target;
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
class CylinderView extends StatefulWidget {
  const CylinderView({
    super.key,
    required this.controller,
    required this.faces,
    required this.faceRect,
    required this.perspective,
    this.hideLeftAtRest = false,
    this.mirror = false,
    this.mirrorOpacity = 0.6,
    this.bleed = 0,
    this.contentChanges,
    this.faceVersion,
    this.stepDeg,
    this.frontOnlyAtRest = false,
  });

  final CylinderController controller;

  /// Desktop edit side: at rest only the front panel is drawn (it fills the
  /// side); the neighbours show only while the cylinder turns.
  final bool frontOnlyAtRest;

  /// See [CylinderGeometry.fixedStepDeg].
  final double? stepDeg;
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

  /// How far a panel paints outside its own box (its drop shadow). The
  /// picture taken of a panel while the cylinder turns includes this margin.
  final double bleed;

  /// Notifies when the content of some panel may have changed, and
  /// [faceVersion] tells which: a panel's cached picture is thrown away when
  /// the value returned for its index changes.
  final Listenable? contentChanges;
  final int Function(int index)? faceVersion;

  /// Panels further than this many steps from the front are not painted.
  static const double buildRange = 3.6;

  /// Panels are kept built (laid out, but not painted) this many steps past
  /// [buildRange], so the ones a turn brings into view are already there
  /// when the turn starts instead of being built during its first frame.
  static const double keepReady = 1.1;

  @override
  State<CylinderView> createState() => _CylinderViewState();
}

class _CylinderViewState extends State<CylinderView> {
  /// The resting position the set of built panels is centred on. It only
  /// moves while the cylinder is still (or after turning more than a step),
  /// so no panel has to be built in the middle of a turn.
  late int _readyCenter = widget.controller.position.round();

  // Pictures. A panel that is not being used is drawn once into a picture,
  // and the picture is what gets moved, faded and drawn, instead of drawing
  // the panel's text and shapes again in 3D on every frame. Only the front
  // panel at rest is live (and editable); it becomes a picture the moment
  // the cylinder starts to turn. Pictures are kept from one turn to the
  // next, so starting a turn only has to take one: the front panel's.
  final Map<int, SnapshotController> _pictures = {};
  final Map<int, int> _versions = {};
  bool _wasMoving = false;
  int? _liveAtStart;
  late int _restFront = widget.controller.front;

  SnapshotController _picture(int i) => _pictures.putIfAbsent(i, () {
        _versions[i] = widget.faceVersion?.call(i) ?? 0;
        return SnapshotController(allowSnapshotting: true);
      });

  /// Throws away the pictures of panels whose content changed.
  void _onContentChanged() {
    final version = widget.faceVersion;
    if (version == null) return;
    for (final i in _pictures.keys) {
      final v = version(i);
      if (_versions[i] != v) {
        _versions[i] = v;
        _pictures[i]!.clear();
      }
    }
  }

  void _clearPictures() {
    for (final c in _pictures.values) {
      c.clear();
    }
  }

  @override
  void initState() {
    super.initState();
    widget.contentChanges?.addListener(_onContentChanged);
  }

  @override
  void didUpdateWidget(CylinderView old) {
    super.didUpdateWidget(old);
    if (old.contentChanges != widget.contentChanges) {
      old.contentChanges?.removeListener(_onContentChanged);
      widget.contentChanges?.addListener(_onContentChanged);
    }
    if (!identical(old.faces, widget.faces) ||
        old.faceRect.size != widget.faceRect.size ||
        old.bleed != widget.bleed) {
      // different panels, size or corner radius: every picture is stale
      _clearPictures();
    }
    _onContentChanged();
  }

  @override
  void dispose() {
    widget.contentChanges?.removeListener(_onContentChanged);
    for (final c in _pictures.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final controller = widget.controller;
    final mirror = widget.mirror;
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) {
        final faces = widget.faces;
        final n = faces.length;
        final geo = CylinderGeometry(
            count: n,
            faceWidth: widget.faceRect.width,
            perspective: widget.perspective,
            fixedStepDeg: widget.stepDeg);
        final pos = controller.position;
        final front = controller.front;
        final moving = controller.moving;
        if (!moving || (pos - _readyCenter).abs() > 1) {
          _readyCenter = pos.round();
        }
        const ready = CylinderView.buildRange + CylinderView.keepReady;

        // (panel, steps from the front, painted)
        final built = <(int, double, bool)>[];
        for (var i = 0; i < n; i++) {
          final rel = CylinderGeometry.wrap(i - pos, n);
          final fromCenter =
              CylinderGeometry.wrap((i - _readyCenter).toDouble(), n);
          var painted = rel.abs() <= CylinderView.buildRange;
          if (mirror && rel > 0.6) painted = false;
          if (widget.hideLeftAtRest && !moving && rel < -0.5) painted = false;
          if (widget.frontOnlyAtRest && !moving && rel.abs() > 0.5) {
            painted = false;
          }
          // at rest the peek copy of the front panel lies wholly under the
          // overview map
          if (mirror && !moving && rel > -0.5) painted = false;
          final keep = fromCenter.abs() <= ready &&
              !(mirror && fromCenter > 0.6 + CylinderView.keepReady);
          if (painted || keep) built.add((i, rel, painted));
        }
        // Flutter does not depth-sort: paint the farthest panels first
        built.sort((a, b) => b.$2.abs().compareTo(a.$2.abs()));

        final bleed = widget.bleed;

        // The panel that was live when a turn started may have been captured
        // with a hovered row or a text cursor; retake its picture afterwards.
        if (moving && !_wasMoving) _liveAtStart = mirror ? null : _restFront;
        if (!moving && _wasMoving) {
          if (_liveAtStart != null && _liveAtStart != front) {
            _pictures[_liveAtStart]?.clear();
          }
          _liveAtStart = null;
        }
        if (!moving) _restFront = front;
        _wasMoving = moving;

        final asPicture = <int, bool>{
          for (final (i, _, _) in built)
            i: mirror || moving || i != front,
        };
        for (final e in asPicture.entries) {
          _picture(e.key).allowSnapshotting = e.value;
        }

        return Stack(
          clipBehavior: Clip.none,
          children: [
            for (final (i, rel, painted) in built)
              Positioned.fromRect(
                key: ValueKey<int>(i),
                rect: widget.faceRect.inflate(bleed),
                // kept in the tree while hidden, so showing it again costs
                // nothing
                child: Offstage(
                  offstage: !painted,
                  child: Transform(
                    transform: geo.faceMatrix(rel),
                    alignment: Alignment.center,
                    child: Opacity(
                      // non-front panels at 60 %; for a picture the fade is
                      // applied when the picture is drawn instead
                      opacity: asPicture[i]! ? 1 : _fade(rel),
                      child: IgnorePointer(
                        // only the front panel is interactive and focusable
                        ignoring: mirror || i != front,
                        child: ExcludeFocus(
                          excluding: mirror || i != front,
                          child: SnapshotWidget(
                            controller: _picture(i),
                            mode: SnapshotMode.permissive,
                            autoresize: true,
                            painter: _PanelPicturePainter(_fade(rel)),
                            child: Padding(
                              padding: EdgeInsets.all(bleed),
                              child: faces[i],
                            ),
                          ),
                        ),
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

  /// Non-front panels are shown at 60 %.
  double _fade(double rel) => widget.mirror
      ? widget.mirrorOpacity
      : 1 - 0.4 * math.min(rel.abs(), 1.0);
}

/// Draws a panel's picture while the cylinder turns, faded to [opacity].
class _PanelPicturePainter extends SnapshotPainter {
  _PanelPicturePainter(this.opacity);
  final double opacity;

  @override
  void paint(PaintingContext context, Offset offset, Size size,
          PaintingContextCallback painter) =>
      painter(context, offset);

  @override
  void paintSnapshot(PaintingContext context, Offset offset, Size size,
      ui.Image image, Size sourceSize, double pixelRatio) {
    context.canvas.drawImageRect(
      image,
      Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
      offset & size,
      Paint()
        ..filterQuality = FilterQuality.low
        ..color = Color.fromRGBO(0, 0, 0, opacity),
    );
  }

  @override
  bool shouldRepaint(_PanelPicturePainter oldPainter) =>
      oldPainter.opacity != opacity;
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
