import 'package:material_ui/material_ui.dart';
import 'package:path_drawing/path_drawing.dart';
import 'package:provider/provider.dart';

import '../data/categories.dart';
import '../data/pins.dart';
import '../state/pin_controller.dart';
import '../state/style_controller.dart';
import '../theme/tokens.dart';
import 'color_row.dart';
import 'flat_icon.dart';
import 'glass_panel.dart';

// The desktop edit side: two cards, Pins and Colors, each in a basic and an
// advanced version. They fill the edit side edge to edge (no border, no
// corner radius) and turn on the cylinder like the old category panels.

/// Tint of the edit card at [index] (the app's panel tints).
Color editCardTint(int index) =>
    Tokens.panelTints[index % Tokens.panelTints.length];

/// Room left free at the top (for the top-right icons) and at the bottom
/// (for the ruler).
const EdgeInsets _cardPadding = EdgeInsets.fromLTRB(28, 62, 28, 160);

const _snap = Cubic(0.2, 0.8, 0.2, 1);
const _collapseDuration = Duration(milliseconds: 320);

Color _styleColor(StyleController style, String id) {
  final dot = id.indexOf('.');
  return style.colorOf(int.parse(id.substring(0, dot)), id.substring(dot + 1));
}

PinCategory _category(String id) => pinCategories.firstWhere((c) => c.id == id);

/// The Pins card; [advanced] shows every pin type.
class PinsCard extends StatelessWidget {
  const PinsCard({super.key, required this.advanced});
  final bool advanced;

  @override
  Widget build(BuildContext context) =>
      advanced ? const _AdvancedPins() : const _BasicPins();
}

/// The Colors card; [advanced] shows all the style's colours.
class ColorsCard extends StatelessWidget {
  const ColorsCard({super.key, required this.advanced});
  final bool advanced;

  @override
  Widget build(BuildContext context) =>
      advanced ? const _AdvancedColors() : const _BasicColors();
}

// ------------------------------------------------------------------ frame

class _CardFrame extends StatelessWidget {
  const _CardFrame({
    required this.tint,
    required this.advanced,
    required this.title,
    required this.children,
  });

  final Color tint;
  final bool advanced;
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return GlassPanel(
      radius: 0,
      tint: tint,
      border: false,
      shadow: OuterShadow.panel,
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Tokens.fg),
        child: ListView(
          primary: false,
          padding: _cardPadding,
          children: [
            Text(
              advanced ? 'ADVANCED SETTINGS' : 'BASIC SETTINGS',
              style: const TextStyle(
                  fontSize: 11,
                  letterSpacing: 1.3,
                  fontWeight: FontWeight.w600,
                  color: Tokens.fgSoft),
            ),
            const SizedBox(height: 4),
            Text(title,
                style: const TextStyle(
                    fontSize: 22, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            ...children,
          ],
        ),
      ),
    );
  }
}

class _GroupLabel extends StatelessWidget {
  const _GroupLabel(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(0, 18, 0, 4),
        child: Text(
          text.toUpperCase(),
          style: const TextStyle(
              fontSize: 11,
              letterSpacing: 1.1,
              fontWeight: FontWeight.w600,
              color: Tokens.fgSoft),
        ),
      );
}

// --------------------------------------------------------------- controls

/// On / off switch in the app's cream style.
class PinToggle extends StatelessWidget {
  const PinToggle(
      {super.key, required this.value, required this.onChanged, required this.label});
  final bool value;
  final ValueChanged<bool> onChanged;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
        toggled: value,
        button: true,
        label: label,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => onChanged(!value),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 40,
              height: 22,
              padding: const EdgeInsets.all(2),
              decoration: BoxDecoration(
                color: value ? Tokens.cream(0.24) : const Color(0x383C2819),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                    color: Tokens.cream(value ? 0.45 : 0.18)),
              ),
              child: AnimatedAlign(
                duration: const Duration(milliseconds: 200),
                curve: _snap,
                alignment:
                    value ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  width: 16,
                  height: 16,
                  decoration: const BoxDecoration(
                      color: Tokens.fg, shape: BoxShape.circle),
                ),
              ),
            ),
          ),
        ),
      );
}

/// "− from z15 +" (or "Pin − 16 +").
class ZoomStepper extends StatelessWidget {
  const ZoomStepper({
    super.key,
    this.label,
    required this.value,
    required this.onMinus,
    required this.onPlus,
    this.enabled = true,
    this.valueWidth = 64,
  });

  final String? label;
  final String value;
  final VoidCallback onMinus, onPlus;
  final bool enabled;
  final double valueWidth;

  @override
  Widget build(BuildContext context) {
    final body = Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: const Color(0x383C2819),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Tokens.cream(0.18)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (label != null)
            Padding(
              padding: const EdgeInsets.only(left: 6, right: 2),
              child: Text(label!,
                  style: const TextStyle(fontSize: 10.5, color: Tokens.fgSoft)),
            ),
          _StepButton(glyph: '−', label: 'earlier', onTap: onMinus),
          SizedBox(
            width: valueWidth,
            child: Text(
              value,
              textAlign: TextAlign.center,
              maxLines: 1,
              softWrap: false,
              style: const TextStyle(
                  fontFamily: Tokens.monoFamily,
                  fontFamilyFallback: Tokens.monoFallback,
                  fontSize: 12),
            ),
          ),
          _StepButton(glyph: '+', label: 'later', onTap: onPlus),
        ],
      ),
    );
    return IgnorePointer(
      ignoring: !enabled,
      child: AnimatedOpacity(
        opacity: enabled ? 1 : 0.4,
        duration: const Duration(milliseconds: 150),
        child: body,
      ),
    );
  }
}

class _StepButton extends StatefulWidget {
  const _StepButton({required this.glyph, required this.label, required this.onTap});
  final String glyph, label;
  final VoidCallback onTap;

  @override
  State<_StepButton> createState() => _StepButtonState();
}

class _StepButtonState extends State<_StepButton> {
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
              duration: const Duration(milliseconds: 120),
              width: 24,
              height: 24,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Tokens.cream(_hover ? 0.15 : 0),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(widget.glyph, style: const TextStyle(fontSize: 14)),
            ),
          ),
        ),
      );
}

/// Map pin in the category's colour.
class PinIcon extends StatelessWidget {
  const PinIcon({super.key, required this.color, this.size = 22});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(
      size: Size.square(size), painter: _PinPainter(color));
}

final Path _pinPath =
    parseSvgPathData('M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z');

class _PinPainter extends CustomPainter {
  _PinPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24);
    canvas.drawPath(_pinPath, Paint()..color = color);
    canvas.drawPath(
        _pinPath,
        Paint()
          ..color = const Color(0xFFFFFFFF)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5);
    canvas.drawCircle(
        const Offset(12, 10), 2.6, Paint()..color = const Color(0xFFFFFFFF));
    canvas.restore();
  }

  @override
  bool shouldRepaint(_PinPainter old) => old.color != color;
}

class _PillButton extends StatefulWidget {
  const _PillButton({super.key, required this.text, required this.onTap});
  final String text;
  final VoidCallback onTap;

  @override
  State<_PillButton> createState() => _PillButtonState();
}

class _PillButtonState extends State<_PillButton> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) => MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hover = true),
        onExit: (_) => setState(() => _hover = false),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 120),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: Tokens.cream(_hover ? 0.24 : 0.14),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Tokens.cream(0.3)),
            ),
            child: Text(widget.text, style: const TextStyle(fontSize: 12)),
          ),
        ),
      );
}

/// A group box whose body slides open and closed (with a fade) and whose
/// chevron turns.
class CollapsibleGroup extends StatefulWidget {
  const CollapsibleGroup({
    super.key,
    required this.open,
    required this.onToggle,
    required this.title,
    required this.count,
    this.trailing,
    this.extra,
    required this.body,
  });

  final bool open;
  final VoidCallback onToggle;
  final String title;
  final String count;

  /// After the count (the eye button).
  final Widget? trailing;

  /// Between the count and [trailing] (colour dots).
  final Widget? extra;
  final WidgetBuilder body;

  @override
  State<CollapsibleGroup> createState() => _CollapsibleGroupState();
}

class _CollapsibleGroupState extends State<CollapsibleGroup>
    with SingleTickerProviderStateMixin {
  late final AnimationController _anim = AnimationController(
      vsync: this, duration: _collapseDuration, value: widget.open ? 1 : 0);
  late final Animation<double> _curve =
      CurvedAnimation(parent: _anim, curve: _snap);
  bool _hover = false;

  @override
  void didUpdateWidget(CollapsibleGroup old) {
    super.didUpdateWidget(old);
    if (old.open != widget.open) {
      widget.open ? _anim.forward() : _anim.reverse();
    }
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final header = MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _hover = true),
      onExit: (_) => setState(() => _hover = false),
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onToggle,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 120),
          color: Tokens.cream(_hover ? 0.08 : 0),
          padding: const EdgeInsets.fromLTRB(12, 6, 6, 6),
          constraints: const BoxConstraints(minHeight: 44),
          child: Row(
            children: [
              RotationTransition(
                turns: Tween(begin: 0.0, end: 0.25).animate(_curve),
                child: const Text('▸',
                    style: TextStyle(fontSize: 12, color: Tokens.fgSoft)),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(widget.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        fontSize: 14, fontWeight: FontWeight.w700)),
              ),
              Text(widget.count,
                  style: const TextStyle(fontSize: 12, color: Tokens.fgSoft)),
              if (widget.extra != null) ...[
                const SizedBox(width: 8),
                widget.extra!
              ],
              if (widget.trailing != null) ...[
                const SizedBox(width: 2),
                widget.trailing!
              ] else
                const SizedBox(width: 6),
            ],
          ),
        ),
      ),
    );
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: const Color(0x293C2819), // rgba(60,40,25,.16)
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Tokens.cream(0.16)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          header,
          AnimatedBuilder(
            animation: _anim,
            builder: (context, _) => _anim.isDismissed
                ? const SizedBox.shrink()
                : ClipRect(
                    child: Align(
                      alignment: Alignment.topCenter,
                      heightFactor: _curve.value,
                      child: Opacity(
                        opacity: _curve.value.clamp(0.0, 1.0),
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
                          child: widget.body(context),
                        ),
                      ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}

/// Eye: something in the group is shown (tap hides all); crossed-out eye:
/// all hidden (tap shows all).
class _EyeButton extends StatelessWidget {
  const _EyeButton(
      {super.key, required this.visible, required this.title, required this.onTap});
  final bool visible;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: visible ? 'Hide all' : 'Show all',
        child: _IconTap(
          paths: visible ? IconPaths.eye : IconPaths.eyeOff,
          color: visible ? Tokens.fg : Tokens.cream(0.38),
          label: '${visible ? 'Hide' : 'Show'} all in $title',
          onTap: onTap,
        ),
      );
}

class _IconTap extends StatefulWidget {
  const _IconTap(
      {required this.paths,
      required this.color,
      required this.label,
      required this.onTap});
  final List<String> paths;
  final Color color;
  final String label;
  final VoidCallback onTap;

  @override
  State<_IconTap> createState() => _IconTapState();
}

class _IconTapState extends State<_IconTap> {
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
              duration: const Duration(milliseconds: 120),
              width: 32,
              height: 32,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Tokens.cream(_hover ? 0.18 : 0),
                borderRadius: BorderRadius.circular(8),
              ),
              child: CustomPaint(
                size: const Size.square(18),
                painter: FlatIconPainter(
                    paths: widget.paths,
                    color: widget.color,
                    strokeWidth: 2,
                    shadow: false),
              ),
            ),
          ),
        ),
      );
}

// -------------------------------------------------------------- basic pins

class _BasicPins extends StatelessWidget {
  const _BasicPins();

  @override
  Widget build(BuildContext context) {
    final pins = context.watch<PinController>();
    final style = context.watch<StyleController>();
    Widget row(PinCategory cat) {
      final on = pins.categoryOn(cat.id);
      return _HoverRow(
        key: ValueKey('pin-cat-${cat.id}'),
        child: Row(
          children: [
            Opacity(
                opacity: on ? 1 : 0.4,
                child: PinIcon(color: _styleColor(style, cat.colorId))),
            const SizedBox(width: 12),
            Expanded(
              child: Opacity(
                opacity: on ? 1 : 0.4,
                child: Text(cat.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13.5)),
              ),
            ),
            ZoomStepper(
              key: ValueKey('pin-cat-zoom-${cat.id}'),
              value: 'from z${pins.categoryZoom(cat.id)}',
              enabled: on,
              onMinus: () => pins.shiftCategory(cat.id, -1),
              onPlus: () => pins.shiftCategory(cat.id, 1),
            ),
            const SizedBox(width: 12),
            PinToggle(
              key: ValueKey('pin-cat-toggle-${cat.id}'),
              value: on,
              label: 'Show ${cat.label}',
              onChanged: (v) => pins.setCategoryOn(cat.id, v),
            ),
          ],
        ),
      );
    }

    return _CardFrame(
      tint: editCardTint(0),
      advanced: false,
      title: 'Pins',
      children: [
        const _GroupLabel('Points of interest'),
        for (final c in pinCategories)
          if (c.id != markersCategory) row(c),
        const _GroupLabel('My markers'),
        row(_category(markersCategory)),
      ],
    );
  }
}

class _HoverRow extends StatefulWidget {
  const _HoverRow({super.key, required this.child});
  final Widget child;

  @override
  State<_HoverRow> createState() => _HoverRowState();
}

class _HoverRowState extends State<_HoverRow> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) => MouseRegion(
        onEnter: (_) => setState(() => _hover = true),
        onExit: (_) => setState(() => _hover = false),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          margin: const EdgeInsets.only(bottom: 2),
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
          decoration: BoxDecoration(
            color: Tokens.cream(_hover ? 0.1 : 0),
            borderRadius: BorderRadius.circular(10),
          ),
          child: widget.child,
        ),
      );
}

// ----------------------------------------------------------- advanced pins

class _AdvancedPins extends StatefulWidget {
  const _AdvancedPins();

  @override
  State<_AdvancedPins> createState() => _AdvancedPinsState();
}

class _AdvancedPinsState extends State<_AdvancedPins> {
  bool _byZoom = false;
  Set<String> _open = {'food', 'parking'};

  static String _zoomKey(PinState s) => s.on ? '${s.pinZoom}' : 'off';

  void _toggle(String gid) => setState(
      () => _open.contains(gid) ? _open.remove(gid) : _open.add(gid));

  @override
  Widget build(BuildContext context) {
    final pins = context.watch<PinController>();
    final style = context.watch<StyleController>();

    Widget group(String gid, String title, List<PinType> list, bool zoomGroup) {
      final on = list.where((t) => pins.of(t.id).on).length;
      final visible = on > 0;
      return CollapsibleGroup(
        key: ValueKey('pin-group-$gid'),
        open: _open.contains(gid),
        onToggle: () => _toggle(gid),
        title: title,
        count: zoomGroup
            ? '${list.length} type${list.length == 1 ? '' : 's'}'
            : '$on/${list.length} shown',
        trailing: _EyeButton(
          key: ValueKey('pin-eye-$gid'),
          visible: visible,
          title: title,
          onTap: () {
            final ids = list.map((t) => t.id).toList();
            // hiding a whole group also collapses it
            if (visible) setState(() => _open.remove(gid));
            pins.setAllOn(ids, !visible);
          },
        ),
        body: (context) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.only(bottom: 6, top: 2),
              child: Wrap(spacing: 6, runSpacing: 6, children: [
                _PillButton(
                    key: ValueKey('pin-earlier-$gid'),
                    text: 'All earlier −1',
                    onTap: () =>
                        pins.shiftAll(list.map((t) => t.id), -1)),
                _PillButton(
                    key: ValueKey('pin-later-$gid'),
                    text: 'All later +1',
                    onTap: () => pins.shiftAll(list.map((t) => t.id), 1)),
              ]),
            ),
            for (final t in list)
              _PinTypeRow(
                type: t,
                state: pins.of(t.id),
                color: _styleColor(style, _category(t.category).colorId),
                pins: pins,
              ),
          ],
        ),
      );
    }

    final groups = <Widget>[];
    if (!_byZoom) {
      for (final c in pinCategories) {
        groups.add(group(c.id, c.label,
            PinController.typesOf(c.id).toList(), false));
      }
    } else {
      final keys = {for (final t in pinTypes) _zoomKey(pins.of(t.id))}.toList()
        ..sort((a, b) =>
            (a == 'off' ? 99 : int.parse(a)) - (b == 'off' ? 99 : int.parse(b)));
      for (final k in keys) {
        final list =
            pinTypes.where((t) => _zoomKey(pins.of(t.id)) == k).toList();
        groups.add(group(
            'z:$k',
            k == 'off'
                ? 'Hidden'
                : 'Pins from zoom $k · ${zoomPlace(int.parse(k))}',
            list,
            true));
      }
    }

    return _CardFrame(
      tint: editCardTint(0),
      advanced: true,
      title: 'Pins',
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 6),
          child: Row(children: [
            const Text('Group by',
                style: TextStyle(fontSize: 12, color: Tokens.fgSoft)),
            const SizedBox(width: 10),
            _Segment(
              options: const ['Category', 'Zoom level'],
              selected: _byZoom ? 1 : 0,
              onSelect: (i) => setState(() {
                _byZoom = i == 1;
                _open = _byZoom
                    ? {for (final t in pinTypes) 'z:${_zoomKey(pins.of(t.id))}'}
                    : {'food', 'parking'};
              }),
            ),
          ]),
        ),
        const Padding(
          padding: EdgeInsets.only(bottom: 10),
          child: Text(
            'Zoom guide: 10–12 city · 13–14 neighbourhood · 15 district · '
            '16 a few blocks · 17 street · 18–21 building.',
            style: TextStyle(fontSize: 11.5, color: Tokens.fgSoft),
          ),
        ),
        ...groups,
      ],
    );
  }
}

class _PinTypeRow extends StatelessWidget {
  const _PinTypeRow(
      {required this.type,
      required this.state,
      required this.color,
      required this.pins});
  final PinType type;
  final PinState state;
  final Color color;
  final PinController pins;

  @override
  Widget build(BuildContext context) {
    final on = state.on;
    String show(int z) => !on ? 'off' : (z == PinType.noName ? '—' : '$z');
    final steps = Row(mainAxisSize: MainAxisSize.min, children: [
      ZoomStepper(
        key: ValueKey('pin-zoom-${type.id}'),
        label: 'Pin',
        value: show(state.pinZoom),
        enabled: on,
        valueWidth: 26,
        onMinus: () => pins.stepPin(type.id, -1),
        onPlus: () => pins.stepPin(type.id, 1),
      ),
      const SizedBox(width: 6),
      ZoomStepper(
        key: ValueKey('name-zoom-${type.id}'),
        label: 'Name',
        value: show(state.nameZoom),
        enabled: on && state.nameZoom != PinType.noName,
        valueWidth: 26,
        onMinus: () => pins.stepName(type.id, -1),
        onPlus: () => pins.stepName(type.id, 1),
      ),
    ]);
    final name = Row(children: [
      PinToggle(
        key: ValueKey('pin-toggle-${type.id}'),
        value: on,
        label: 'Show ${type.label}',
        onChanged: (v) => pins.setOn(type.id, v),
      ),
      const SizedBox(width: 10),
      Opacity(opacity: on ? 1 : 0.4, child: PinIcon(color: color)),
      const SizedBox(width: 8),
      Expanded(
        child: Opacity(
          opacity: on ? 1 : 0.4,
          child: Text(type.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13.5)),
        ),
      ),
    ]);
    return _HoverRow(
      key: ValueKey('pin-row-${type.id}'),
      child: LayoutBuilder(
        builder: (context, c) => c.maxWidth < 420
            ? Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                name,
                const SizedBox(height: 4),
                steps,
              ])
            : Row(children: [Expanded(child: name), steps]),
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment(
      {required this.options, required this.selected, required this.onSelect});
  final List<String> options;
  final int selected;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(
          color: const Color(0x383C2819),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: Tokens.cream(0.18)),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          for (var i = 0; i < options.length; i++)
            MouseRegion(
              cursor: SystemMouseCursors.click,
              child: GestureDetector(
                key: ValueKey('segment-$i'),
                behavior: HitTestBehavior.opaque,
                onTap: () => onSelect(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                  decoration: BoxDecoration(
                    color: Tokens.cream(i == selected ? 0.24 : 0),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                        color: Tokens.cream(i == selected ? 0.45 : 0)),
                  ),
                  child:
                      Text(options[i], style: const TextStyle(fontSize: 13)),
                ),
              ),
            ),
        ]),
      );
}

// ------------------------------------------------------------ basic colours

/// (category, key, label) of the colours on the basic Colors card.
const List<(String, List<(int, String, String)>)> basicColorGroups = [
  ('Base map', [
    (1, 'land', 'Land'),
    (2, 'water', 'Water'),
    (3, 'wood', 'Forest / wood'),
    (3, 'park', 'Park'),
    (4, 'building', 'Buildings'),
  ]),
  ('Roads & transit', [
    (8, 'motorway', 'Motorway'),
    (8, 'primary', 'Primary'),
    (8, 'secondary', 'Secondary'),
    (8, 'residential', 'Minor roads'),
    (11, 'rail', 'Rail'),
  ]),
  ('Labels & boundaries', [
    (13, 'pl-city', 'Place labels'),
    (2, 'water-label', 'Water labels'),
    (15, 'admin-inner', 'Admin boundary'),
  ]),
];

int get basicColorCount =>
    basicColorGroups.fold(0, (n, g) => n + g.$2.length);

int get allColorCount => categories.fold(0, (n, c) => n + c.colorCount);

Widget _colorRow(StyleController style, int num, String key, String label) =>
    ColorRow(
      key: ValueKey('color-$num.$key'),
      label: label,
      color: style.shownColor(num, key),
      onChanged: (c) => style.setShownColor(num, key, c),
      onHighlight: (_) {},
      showHex: true,
      hexOpensPicker: true,
      swatchKey: ValueKey('swatch-$num.$key'),
      hexKey: ValueKey('hex-$num.$key'),
    );

class _BasicColors extends StatelessWidget {
  const _BasicColors();

  @override
  Widget build(BuildContext context) {
    final style = context.watch<StyleController>();
    return _CardFrame(
      tint: editCardTint(1),
      advanced: false,
      title: 'Colors',
      children: [
        for (final (title, items) in basicColorGroups) ...[
          _GroupLabel(title),
          for (final (num, key, label) in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 2),
              child: _colorRow(style, num, key, label),
            ),
        ],
      ],
    );
  }
}

// --------------------------------------------------------- advanced colours

class _AdvancedColors extends StatefulWidget {
  const _AdvancedColors();

  @override
  State<_AdvancedColors> createState() => _AdvancedColorsState();
}

class _AdvancedColorsState extends State<_AdvancedColors> {
  final TextEditingController _search = TextEditingController();
  final Set<int> _open = {1, 2};

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final style = context.watch<StyleController>();
    final q = _search.text.trim().toLowerCase();

    final sections = <Widget>[];
    for (final cat in categories) {
      final catMatch = q.isEmpty || cat.title.toLowerCase().contains(q);
      final groups = [
        for (final g in cat.groups)
          (
            g.title,
            [
              for (final it in g.items)
                if (catMatch || it.label.toLowerCase().contains(q)) it
            ]
          )
      ].where((g) => g.$2.isNotEmpty).toList();
      if (groups.isEmpty) continue;
      sections.add(CollapsibleGroup(
        key: ValueKey('color-group-${cat.num}'),
        open: q.isNotEmpty || _open.contains(cat.num),
        onToggle: () => setState(() =>
            _open.contains(cat.num) ? _open.remove(cat.num) : _open.add(cat.num)),
        title: cat.title,
        count: '${cat.colorCount} colours',
        extra: Row(mainAxisSize: MainAxisSize.min, children: [
          for (final it in cat.items.take(6))
            Container(
              width: 10,
              height: 10,
              margin: const EdgeInsets.only(left: 3),
              decoration: BoxDecoration(
                color: style.shownColor(cat.num, it.key),
                shape: BoxShape.circle,
                border: Border.all(color: Tokens.cream(0.5)),
              ),
            ),
        ]),
        body: (context) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final (title, items) in groups) ...[
              if (cat.groups.length > 1) _GroupLabel(title),
              for (final it in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 2),
                  child: _colorRow(style, cat.num, it.key, it.label),
                ),
            ],
          ],
        ),
      ));
    }

    return _CardFrame(
      tint: editCardTint(1),
      advanced: true,
      title: 'Colors',
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 10),
          child: TextField(
            key: const ValueKey('color-search'),
            controller: _search,
            onChanged: (_) => setState(() {}),
            style: const TextStyle(fontSize: 14, color: Tokens.fg),
            cursorColor: Tokens.fg,
            decoration: InputDecoration(
              isDense: true,
              hintText: 'Search colours (e.g. motorway, park, label)',
              hintStyle: TextStyle(color: Tokens.cream(0.38)),
              filled: true,
              fillColor: Tokens.cream(0.14),
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: Tokens.cream(0.3)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: Tokens.cream(0.6)),
              ),
            ),
          ),
        ),
        if (sections.isEmpty)
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Text('Nothing matches.',
                style: TextStyle(fontSize: 13, color: Tokens.fgSoft)),
          ),
        ...sections,
      ],
    );
  }
}
