import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/pins.dart';
import '../state/pin_controller.dart';
import '../state/style_controller.dart';
import '../theme/tokens.dart';
import 'cylinder.dart';
import 'edit_cards.dart';
import 'flat_icon.dart';
import 'overview_map.dart';
import 'ruler.dart';
import 'title_bar.dart';

/// Desktop layout: the map preview on the left, a drag bar, and the edit
/// side on the right (cards on a turning cylinder, the ruler along the
/// bottom, the Advanced settings toggle and the menu at the top right).
class DesktopEditor extends StatefulWidget {
  const DesktopEditor({
    super.key,
    required this.cylinder,
    required this.faces,
    required this.advanced,
    required this.onToggleAdvanced,
    required this.onOpenTools,
  });

  final CylinderController cylinder;

  /// The Pins and Colors cards.
  final List<Widget> faces;
  final bool advanced;
  final VoidCallback onToggleAdvanced;
  final VoidCallback onOpenTools;

  /// Share of the width the map takes at first (left : right = 4 : 6).
  static const double defaultSplit = 0.4;
  static const double minSplit = 0.25, maxSplit = 0.75;
  static const double barWidth = 8;

  /// Angle between the two cards on the cylinder.
  static const double cardStepDeg = 36;

  /// How far the edit side pulls back mid-turn, so the neighbouring card
  /// peeks in at the side.
  static const double turnPullBack = 0.16;

  @override
  State<DesktopEditor> createState() => DesktopEditorState();
}

class DesktopEditorState extends State<DesktopEditor> {
  double _split = DesktopEditor.defaultSplit;
  bool _barHover = false, _barDrag = false;
  late final Listenable _contentChanges = Listenable.merge(
      [context.read<StyleController>(), context.read<PinController>()]);

  /// Share of the width the map takes.
  double get split => _split;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, box) {
      final w = box.maxWidth;
      final leftW = (w * _split).clamp(math.min(280.0, w / 2), w * 0.8).toDouble();
      return Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(width: leftW, child: _mapSide(w)),
          _bar(w),
          Expanded(child: _editSide()),
        ],
      );
    });
  }

  Widget _mapSide(double screenW) {
    final safeTop = MediaQuery.paddingOf(context).top;
    return ColoredBox(
      color: Tokens.mapLand,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const OverviewMap(key: ValueKey('overview-map'), mobile: false),
          Positioned(
            left: 16,
            top: safeTop + 13,
            child: Opacity(
              opacity: 0.6,
              child: AppTitle(
                fontSize: (screenW * 0.015).clamp(16.0, 20.0),
                onBrush: widget.onOpenTools,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _bar(double w) {
    final active = _barHover || _barDrag;
    return MouseRegion(
      cursor: SystemMouseCursors.resizeColumn,
      onEnter: (_) => setState(() => _barHover = true),
      onExit: (_) => setState(() => _barHover = false),
      child: GestureDetector(
        key: const ValueKey('split-bar'),
        behavior: HitTestBehavior.opaque,
        onHorizontalDragStart: (_) => setState(() => _barDrag = true),
        onHorizontalDragEnd: (_) => setState(() => _barDrag = false),
        onHorizontalDragCancel: () => setState(() => _barDrag = false),
        onHorizontalDragUpdate: (d) => setState(() {
          _split = ((_split * w + (d.primaryDelta ?? 0)) / w)
              .clamp(DesktopEditor.minSplit, DesktopEditor.maxSplit);
        }),
        child: SizedBox(
          width: DesktopEditor.barWidth,
          child: Center(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: 2,
              height: 44,
              decoration: BoxDecoration(
                color: active ? Tokens.fg : Tokens.cream(0.38),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _editSide() {
    final pins = context.watch<PinController>();
    context.watch<StyleController>();
    final adv = widget.advanced;
    final cats = pinCategories.length;
    final catsOn = pinCategories.where((c) => pins.categoryOn(c.id)).length;
    final stops = [
      RulerStop(
        label: 'Pins',
        count: adv
            ? '${pins.shownCount} of ${pinTypes.length} types'
            : '$catsOn of $cats shown',
        tint: editCardTint(0),
      ),
      RulerStop(
        label: 'Colors',
        count: '${adv ? allColorCount : basicColorCount} colours',
        tint: editCardTint(1),
      ),
    ];
    final safeTop = MediaQuery.paddingOf(context).top;

    return Stack(
      fit: StackFit.expand,
      children: [
        ClipRect(
          child: LayoutBuilder(builder: (context, box) => _stage(box.biggest)),
        ),
        Positioned(
          right: 12,
          top: safeTop + 2,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _advancedButton(adv),
              const SizedBox(width: 2),
              FlatIconButton(
                key: const ValueKey('tools-button'),
                paths: IconPaths.hamburger,
                semanticLabel: 'Menu',
                iconSize: 30,
                width: 48,
                height: 48,
                onPressed: widget.onOpenTools,
              ),
            ],
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: EditRuler(controller: widget.cylinder, stops: stops),
        ),
      ],
    );
  }

  Widget _advancedButton(bool on) => Tooltip(
        message: on ? 'Advanced settings: on' : 'Advanced settings',
        child: Semantics(
          toggled: on,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            decoration: BoxDecoration(
              color: Tokens.cream(on ? 0.18 : 0),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Tokens.cream(on ? 0.45 : 0)),
            ),
            child: FlatIconButton(
              key: const ValueKey('advanced-button'),
              paths: IconPaths.sliders,
              semanticLabel: 'Advanced settings',
              iconSize: 24,
              width: 44,
              height: 44,
              strokeWidth: 2.4,
              highlighted: on,
              onPressed: widget.onToggleAdvanced,
            ),
          ),
        ),
      );

  Widget _stage(Size size) {
    if (size.isEmpty) return const SizedBox.shrink();
    final style = context.read<StyleController>();
    final pins = context.read<PinController>();
    final screen = MediaQuery.sizeOf(context);
    final cylinder = widget.cylinder;
    return AnimatedBuilder(
      animation: cylinder,
      builder: (context, child) {
        // pull back mid-turn (0 at rest, deepest half way between cards)
        final p = cylinder.position;
        final pull = cylinder.moving ? math.sin(math.pi * (p - p.floor())) : 0.0;
        return Transform.scale(
          scale: 1 - DesktopEditor.turnPullBack * pull,
          child: child,
        );
      },
      child: CylinderView(
        key: const ValueKey('edit-cylinder'),
        controller: cylinder,
        faces: widget.faces,
        faceRect: Offset.zero & size,
        perspective: 1.4 * math.max(screen.width, screen.height),
        stepDeg: DesktopEditor.cardStepDeg,
        frontOnlyAtRest: true,
        bleed: 80,
        contentChanges: _contentChanges,
        faceVersion: (_) => Object.hash(style.revision, pins.revision),
      ),
    );
  }
}
