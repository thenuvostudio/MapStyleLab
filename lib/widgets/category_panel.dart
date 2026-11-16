import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/categories.dart';
import '../state/style_controller.dart';
import '../theme/tokens.dart';
import 'color_row.dart';
import 'cylinder.dart';
import 'glass_panel.dart';
import 'overview_map.dart';
import 'previews/category_previews.dart';
import 'previews/map_draw.dart';

/// One cylinder panel: the category's map preview on top (≈ 45 %), its
/// colour settings below.
class CategoryPanel extends StatefulWidget {
  const CategoryPanel({
    super.key,
    required this.category,
    required this.radius,
    this.interactive = true,
  });

  final StyleCategory category;
  final double radius;

  /// False for the display-only copy shown in the desktop left peek.
  final bool interactive;

  @override
  State<CategoryPanel> createState() => _CategoryPanelState();
}

class _CategoryPanelState extends State<CategoryPanel> {
  /// Rows currently hovered or focused, most recent last.
  final List<String> _highlighted = [];
  final ScrollController _scroll = ScrollController();

  void _onHighlight(String key, bool on) {
    setState(() {
      _highlighted.remove(key);
      if (on) _highlighted.add(key);
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cat = widget.category;
    final style = context.watch<StyleController>();
    final variant = style.variantOf(cat.num);
    final tint = Tokens.panelTints[(cat.num - 1) % Tokens.panelTints.length];

    return GlassPanel(
      radius: widget.radius,
      tint: tint,
      // the left-peek copy has no drop shadow (it stacked into a dark band)
      shadow: widget.interactive ? OuterShadow.panel : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            flex: 45,
            child: Stack(
              fit: StackFit.expand,
              children: [
                RepaintBoundary(
                  child: CustomPaint(
                    key: widget.interactive
                        ? ValueKey('preview-${cat.num}')
                        : null,
                    painter: MapPainter(
                      features: previewFeatures(cat.num),
                      resolve: (key) => style.shownColor(cat.num, key),
                      revision: style.revision,
                      highlight:
                          _highlighted.isEmpty ? null : _highlighted.last,
                      // Low zoom draws the preview roads thinner
                      roadScale: variant == 1 ? 0.55 : 1,
                    ),
                  ),
                ),
                const MapAttribution(),
              ],
            ),
          ),
          Container(height: 1, color: Tokens.cream(0.4)),
          Expanded(
            flex: 55,
            child: LayoutBuilder(
              builder: (context, constraints) =>
                  _settings(style, variant, constraints.maxWidth > 300),
            ),
          ),
        ],
      ),
    );
  }

  Widget _settings(StyleController style, int variant, bool showHex) {
    final cat = widget.category;
    final count = cat.colorCount;
    Widget inset(Widget child) =>
        Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: child);

    return Scrollbar(
      controller: _scroll,
      child: ListView(
        controller: _scroll,
        primary: false,
        padding: const EdgeInsets.fromLTRB(10, 14, 10, 18),
        children: [
          inset(Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Expanded(
                child: Text.rich(
                  TextSpan(children: [
                    TextSpan(
                      text: '${cat.num.toString().padLeft(2, '0')}  ',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: Tokens.fg.withValues(alpha: 0.55),
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                    TextSpan(text: cat.title),
                  ]),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      color: Tokens.fg),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '$count colour${count == 1 ? '' : 's'}',
                style: const TextStyle(fontSize: 12, color: Tokens.fgSoft),
              ),
            ],
          )),
          const SizedBox(height: 6),
          inset(Text(
            cat.desc,
            style: const TextStyle(
                fontSize: 12.5, height: 1.4, color: Tokens.fgSoft),
          )),
          if (cat.hasVariants) ...[
            const SizedBox(height: 16),
            inset(_segmented(style, variant)),
          ],
          for (final group in cat.groups) ...[
            const SizedBox(height: 16),
            inset(Text(
              group.title.toUpperCase(),
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.1,
                color: Tokens.fgSoft,
              ),
            )),
            const SizedBox(height: 4),
            for (final item in group.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 2),
                child: ColorRow(
                  key: ValueKey('row-${item.key}'),
                  label: item.label,
                  color: style.shownColor(cat.num, item.key),
                  showHex: showHex,
                  interactive: widget.interactive,
                  swatchKey: widget.interactive
                      ? ValueKey('swatch-${cat.num}-${item.key}')
                      : null,
                  hexKey: widget.interactive
                      ? ValueKey('hex-${cat.num}-${item.key}')
                      : null,
                  onChanged: (c) => style.setShownColor(cat.num, item.key, c),
                  onHighlight: (on) => _onHighlight(item.key, on),
                ),
              ),
          ],
          const SizedBox(height: 18),
          inset(Align(
            alignment: Alignment.centerRight,
            child: _PanelButton(
              key: widget.interactive ? ValueKey('reset-${cat.num}') : null,
              label: 'Reset to defaults',
              onTap: () => style.resetCategory(cat.num),
            ),
          )),
        ],
      ),
    );
  }

  /// Standard / Low zoom. Each variant keeps its own values.
  Widget _segmented(StyleController style, int variant) {
    final cat = widget.category;
    return NoCylinderDrag(
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: const Color(0x383C2819), // rgba(60,40,25,.22)
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Tokens.cream(0.18)),
        ),
        child: Row(
          children: [
            for (var i = 0; i < cat.modes!.length; i++) ...[
              if (i > 0) const SizedBox(width: 4),
              Expanded(
                child: Semantics(
                  button: true,
                  selected: variant == i,
                  child: MouseRegion(
                    cursor: SystemMouseCursors.click,
                    child: GestureDetector(
                      key: widget.interactive
                          ? ValueKey('variant-${cat.num}-$i')
                          : null,
                      behavior: HitTestBehavior.opaque,
                      onTap: () => style.setVariant(cat.num, i),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 150),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 7),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: Tokens.cream(variant == i ? 0.24 : 0),
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Text(
                          cat.modes![i],
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: variant == i
                                ? FontWeight.w600
                                : FontWeight.w400,
                            color: variant == i ? Tokens.fg : Tokens.fgSoft,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PanelButton extends StatefulWidget {
  const _PanelButton({super.key, required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  State<_PanelButton> createState() => _PanelButtonState();
}

class _PanelButtonState extends State<_PanelButton> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: NoCylinderDrag(
          child: MouseRegion(
            cursor: SystemMouseCursors.click,
            onEnter: (_) => setState(() => _hover = true),
            onExit: (_) => setState(() => _hover = false),
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: widget.onTap,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(
                  color: Tokens.cream(_hover ? 0.3 : 0.18),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: Tokens.cream(0.3)),
                ),
                child: Text(
                  widget.label,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: Tokens.fg,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}
