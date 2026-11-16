import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/style_controller.dart';
import '../theme/tokens.dart';
import 'flat_icon.dart';
import 'previews/map_draw.dart';
import 'previews/overview_features.dart';

/// "© OpenStreetMap contributors", bottom-right of every map.
class MapAttribution extends StatelessWidget {
  const MapAttribution({super.key});

  @override
  Widget build(BuildContext context) => Positioned(
        right: 0,
        bottom: 0,
        child: IgnorePointer(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: Tokens.cream(0.7),
              borderRadius:
                  const BorderRadius.only(topLeft: Radius.circular(6)),
            ),
            child: const Text(
              '© OpenStreetMap contributors',
              maxLines: 1,
              softWrap: false,
              style: TextStyle(fontSize: 10, height: 1.3, color: Tokens.umber),
            ),
          ),
        ),
      );
}

/// The full map, styled with all categories' colours (standard variant).
///
/// Pan by dragging, zoom with the mouse wheel / pinch and the + / − / reset
/// buttons. On mobile, while the map is at its fitted zoom a swipe is left to
/// the cylinder; once zoomed in, dragging pans the map.
class OverviewMap extends StatefulWidget {
  const OverviewMap({super.key, required this.mobile});
  final bool mobile;

  @override
  State<OverviewMap> createState() => OverviewMapState();
}

class OverviewMapState extends State<OverviewMap> {
  Size _size = Size.zero;
  Rect _vb = const Rect.fromLTWH(0, 0, overviewWidth, overviewHeight);
  double _fitW = overviewWidth;
  final Map<int, Offset> _pointers = {};

  /// The visible part of the map, in map units.
  Rect get viewBox => _vb;

  /// True when a drag pans the map (instead of turning the cylinder).
  bool get capturesDrag => !widget.mobile || _vb.width < _fitW * 0.98;

  /// Fits the 400 x 560 design: match the height and centre horizontally
  /// (or match the width when the view is narrower).
  void _fit() {
    if (_size.isEmpty) return;
    final aspect = _size.width / _size.height;
    const w = overviewWidth, h = overviewHeight;
    _vb = aspect < w / h
        ? Rect.fromLTWH(0, (h - w / aspect) / 2, w, w / aspect)
        : Rect.fromLTWH((w - h * aspect) / 2, 0, h * aspect, h);
    _fitW = _vb.width;
  }

  void resetView() => setState(_fit);

  /// Zooms by [factor] around the point ([cx], [cy]) given as fractions of
  /// the view.
  void zoom(double factor, [double cx = 0.5, double cy = 0.5]) {
    if (_size.isEmpty || factor <= 0) return;
    final aspect = _size.width / _size.height;
    final nw = (_vb.width / factor).clamp(_fitW / 4, _fitW * 1.6);
    final nh = nw / aspect;
    setState(() {
      _vb = Rect.fromLTWH(
        _vb.left + (_vb.width - nw) * cx,
        _vb.top + (_vb.height - nh) * cy,
        nw,
        nh,
      );
    });
  }

  void _panBy(Offset deltaPx) {
    final k = _vb.width / _size.width;
    setState(() => _vb = _vb.shift(-deltaPx * k));
  }

  void _onPointerMove(PointerMoveEvent e) {
    final before = _pointers[e.pointer];
    if (before == null) return;
    if (_pointers.length == 1) {
      _pointers[e.pointer] = e.localPosition;
      if (capturesDrag) _panBy(e.localPosition - before);
      return;
    }
    // pinch: use the first two pointers
    final ids = _pointers.keys.take(2).toList();
    if (!ids.contains(e.pointer)) {
      _pointers[e.pointer] = e.localPosition;
      return;
    }
    final a0 = _pointers[ids[0]]!, b0 = _pointers[ids[1]]!;
    _pointers[e.pointer] = e.localPosition;
    final a1 = _pointers[ids[0]]!, b1 = _pointers[ids[1]]!;
    final d0 = (a0 - b0).distance, d1 = (a1 - b1).distance;
    final mid0 = (a0 + b0) / 2, mid1 = (a1 + b1) / 2;
    if (d0 > 1 && d1 > 1) {
      zoom(d1 / d0, mid1.dx / _size.width, mid1.dy / _size.height);
    }
    _panBy(mid1 - mid0);
  }

  void _onPointerSignal(PointerSignalEvent e) {
    if (e is! PointerScrollEvent || e.scrollDelta.dy == 0) return;
    GestureBinding.instance.pointerSignalResolver.register(e, (event) {
      zoom(
        (event as PointerScrollEvent).scrollDelta.dy < 0 ? 1.15 : 1 / 1.15,
        event.localPosition.dx / _size.width,
        event.localPosition.dy / _size.height,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final style = context.watch<StyleController>();
    return LayoutBuilder(builder: (context, constraints) {
      final size = constraints.biggest;
      if (size != _size) {
        _size = size;
        _fit(); // lay out again on resize
      }
      final capture = capturesDrag;
      return Stack(
        fit: StackFit.expand,
        children: [
          MouseRegion(
            cursor: !capture
                ? MouseCursor.defer
                : _pointers.isEmpty
                    ? SystemMouseCursors.grab
                    : SystemMouseCursors.grabbing,
            child: RawGestureDetector(
              // while panning is active, claim the pointer at once so the
              // cylinder behind the map stays still
              gestures: capture
                  ? {
                      EagerGestureRecognizer:
                          GestureRecognizerFactoryWithHandlers<
                              EagerGestureRecognizer>(
                        () => EagerGestureRecognizer(),
                        (_) {},
                      ),
                    }
                  : const {},
              behavior: HitTestBehavior.translucent,
              child: Listener(
                behavior: HitTestBehavior.opaque,
                onPointerDown: (e) =>
                    setState(() => _pointers[e.pointer] = e.localPosition),
                onPointerMove: _onPointerMove,
                onPointerUp: (e) => setState(() => _pointers.remove(e.pointer)),
                onPointerCancel: (e) =>
                    setState(() => _pointers.remove(e.pointer)),
                onPointerSignal: _onPointerSignal,
                child: RepaintBoundary(
                  child: CustomPaint(
                    size: Size.infinite,
                    painter: MapPainter(
                      features: overviewFeatures,
                      revision: style.revision,
                      viewBox: _vb,
                      resolve: (id) {
                        final dot = id.indexOf('.');
                        return style.colorOf(int.parse(id.substring(0, dot)),
                            id.substring(dot + 1));
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
          const MapAttribution(),
          Positioned(
            right: 12,
            bottom: 30,
            child: _ZoomControl(
              onZoomIn: () => zoom(1.3),
              onZoomOut: () => zoom(1 / 1.3),
              onReset: resetView,
            ),
          ),
        ],
      );
    });
  }
}

/// + / − / reset, in a dark pill.
class _ZoomControl extends StatelessWidget {
  const _ZoomControl(
      {required this.onZoomIn, required this.onZoomOut, required this.onReset});
  final VoidCallback onZoomIn, onZoomOut, onReset;

  @override
  Widget build(BuildContext context) {
    final divider = Container(width: 38, height: 1, color: Tokens.cream(0.2));
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        // solid-ish instead of a live blur: it sits on the map only
        color: const Color(0xB84A3324),
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(
              color: Color(0x4D28190F), offset: Offset(0, 6), blurRadius: 18),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          _PillButton(
              key: const ValueKey('zoom-in'),
              label: 'Zoom in',
              paths: IconPaths.plus,
              onTap: onZoomIn),
          divider,
          _PillButton(
              key: const ValueKey('zoom-out'),
              label: 'Zoom out',
              paths: IconPaths.minus,
              onTap: onZoomOut),
          divider,
          _PillButton(
              key: const ValueKey('zoom-reset'),
              label: 'Reset view',
              paths: IconPaths.reset,
              onTap: onReset),
        ],
      ),
    );
  }
}

class _PillButton extends StatefulWidget {
  const _PillButton(
      {super.key,
      required this.label,
      required this.paths,
      required this.onTap});
  final String label;
  final List<String> paths;
  final VoidCallback onTap;

  @override
  State<_PillButton> createState() => _PillButtonState();
}

class _PillButtonState extends State<_PillButton> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: widget.label,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hover = true),
          onExit: (_) => setState(() => _hover = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: 38,
              height: 38,
              color: _hover ? Tokens.cream(0.16) : Tokens.cream(0),
              alignment: Alignment.center,
              child: CustomPaint(
                size: const Size.square(16),
                painter: FlatIconPainter(
                  paths: widget.paths,
                  color: Tokens.fg,
                  strokeWidth: 2.6,
                  shadow: false,
                ),
              ),
            ),
          ),
        ),
      );
}
