import 'package:flex_color_picker/flex_color_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../data/categories.dart';
import '../theme/tokens.dart';
import 'cylinder.dart';

/// Opens the colour picker; every change is applied live through [onChanged].
Future<void> pickColor(
  BuildContext context, {
  required String label,
  required Color initial,
  required ValueChanged<Color> onChanged,
}) {
  return showDialog<void>(
    context: context,
    builder: (context) => AlertDialog(
      key: const ValueKey('color-picker-dialog'),
      title: Text(label),
      contentPadding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
      content: SingleChildScrollView(
        child: SizedBox(
          width: 300,
          child: ColorPicker(
            color: initial,
            onColorChanged: (c) => onChanged(c.withAlpha(255)),
            pickersEnabled: const {
              ColorPickerType.wheel: true,
              ColorPickerType.primary: true,
              ColorPickerType.accent: false,
              ColorPickerType.both: false,
              ColorPickerType.bw: false,
              ColorPickerType.custom: false,
              ColorPickerType.customSecondary: false,
            },
            enableShadesSelection: false,
            enableOpacity: false,
            showColorCode: true,
            colorCodeHasColor: true,
            wheelDiameter: 220,
            wheelWidth: 18,
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Done'),
        ),
      ],
    ),
  );
}

/// label · round colour swatch (opens a picker) · hex field.
class ColorRow extends StatefulWidget {
  const ColorRow({
    super.key,
    required this.label,
    required this.color,
    required this.onChanged,
    required this.onHighlight,
    required this.showHex,
    this.interactive = true,
    this.swatchKey,
    this.hexKey,
    this.hexOpensPicker = false,
  });

  final String label;
  final Color color;
  final ValueChanged<Color> onChanged;

  /// Called with true while the row is hovered or has focus.
  final ValueChanged<bool> onHighlight;

  /// Hidden on narrow panels (≤ 300 px).
  final bool showHex;

  /// False for the display-only copy in the desktop left peek.
  final bool interactive;
  final Key? swatchKey;
  final Key? hexKey;

  /// Desktop edit side: clicking the hex code opens the colour picker (like
  /// the swatch) instead of being a text field.
  final bool hexOpensPicker;

  @override
  State<ColorRow> createState() => _ColorRowState();
}

class _ColorRowState extends State<ColorRow> {
  late final TextEditingController _text =
      TextEditingController(text: colorToHex(widget.color));
  final FocusNode _hexFocus = FocusNode();
  bool _invalid = false;
  bool _hover = false;
  bool _focusWithin = false;

  @override
  void initState() {
    super.initState();
    _hexFocus.addListener(_onHexFocus);
  }

  @override
  void didUpdateWidget(ColorRow old) {
    super.didUpdateWidget(old);
    // follow outside changes (picker, reset, import) unless the user is typing
    if (old.color != widget.color && !_hexFocus.hasFocus) _showStored();
  }

  @override
  void dispose() {
    _hexFocus
      ..removeListener(_onHexFocus)
      ..dispose();
    _text.dispose();
    super.dispose();
  }

  void _showStored() {
    _text.text = colorToHex(widget.color);
    _invalid = false;
  }

  void _onHexFocus() {
    // on blur the field shows the stored value again
    if (!_hexFocus.hasFocus && mounted) setState(_showStored);
  }

  void _onHexChanged(String value) {
    final color = parseHexColor(value);
    setState(() => _invalid = color == null);
    if (color != null) widget.onChanged(color);
  }

  void _setHighlight({bool? hover, bool? focus}) {
    final before = _hover || _focusWithin;
    _hover = hover ?? _hover;
    _focusWithin = focus ?? _focusWithin;
    final now = _hover || _focusWithin;
    if (mounted) setState(() {});
    if (before != now) widget.onHighlight(now);
  }

  @override
  Widget build(BuildContext context) {
    final row = AnimatedContainer(
      duration: const Duration(milliseconds: 150),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
      decoration: BoxDecoration(
        color: Tokens.cream(_hover || _focusWithin ? 0.1 : 0),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              widget.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13.5, color: Tokens.fg),
            ),
          ),
          const SizedBox(width: 8),
          _swatch(context),
          if (widget.showHex) ...[
            const SizedBox(width: 8),
            SizedBox(width: 84, height: 30, child: _hexField()),
          ],
        ],
      ),
    );
    if (!widget.interactive) return row;

    return NoCylinderDrag(
      child: MouseRegion(
        onEnter: (_) => _setHighlight(hover: true),
        onExit: (_) => _setHighlight(hover: false),
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          onFocusChange: (f) => _setHighlight(focus: f),
          child: row,
        ),
      ),
    );
  }

  void _openPicker(BuildContext context) => pickColor(
        context,
        label: widget.label,
        initial: widget.color,
        onChanged: widget.onChanged,
      );

  Widget _swatch(BuildContext context) {
    final dot = Container(
      key: widget.swatchKey,
      width: 28,
      height: 28,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: widget.color,
        boxShadow: [
          BoxShadow(color: Tokens.cream(0.55), spreadRadius: 2),
          const BoxShadow(
              color: Color(0x4D28190F), offset: Offset(0, 2), blurRadius: 6),
        ],
      ),
    );
    if (!widget.interactive) return dot;
    return Semantics(
      button: true,
      label: '${widget.label} colour',
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => _openPicker(context),
          child: Padding(padding: const EdgeInsets.all(2), child: dot),
        ),
      ),
    );
  }

  Widget _hexField() {
    const style = TextStyle(
      fontFamily: Tokens.monoFamily,
      fontFamilyFallback: Tokens.monoFallback,
      fontSize: 13,
      height: 1.2,
      color: Tokens.fg,
    );
    OutlineInputBorder border(Color c, [double w = 1]) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: BorderSide(color: c, width: w),
        );
    if (widget.interactive && widget.hexOpensPicker) {
      return Semantics(
        button: true,
        label: '${widget.label} hex value, pick a colour',
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          child: GestureDetector(
            key: widget.hexKey,
            behavior: HitTestBehavior.opaque,
            onTap: () => _openPicker(context),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Tokens.cream(_hover ? 0.24 : 0.14),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Tokens.cream(0.3)),
              ),
              child: Text(colorToHex(widget.color), style: style, maxLines: 1),
            ),
          ),
        ),
      );
    }
    if (!widget.interactive) {
      return Container(
        alignment: Alignment.centerLeft,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: BoxDecoration(
          color: Tokens.cream(0.14),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Tokens.cream(0.3)),
        ),
        child: Text(colorToHex(widget.color), style: style, maxLines: 1),
      );
    }
    final idle = _invalid ? Tokens.invalid : Tokens.cream(0.3);
    return Semantics(
      label: '${widget.label} hex value',
      child: TextField(
        key: widget.hexKey,
        controller: _text,
        focusNode: _hexFocus,
        onChanged: _onHexChanged,
        style: style,
        maxLines: 1,
        autocorrect: false,
        enableSuggestions: false,
        cursorColor: Tokens.fg,
        cursorWidth: 1.5,
        textAlignVertical: TextAlignVertical.center,
        inputFormatters: [
          LengthLimitingTextInputFormatter(7),
          FilteringTextInputFormatter.deny(RegExp(r'\s')),
        ],
        decoration: InputDecoration(
          isDense: true,
          filled: true,
          fillColor: Tokens.cream(0.14),
          hoverColor: Tokens.cream(0.08),
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
          enabledBorder: border(idle),
          focusedBorder: border(_invalid ? Tokens.invalid : Tokens.sand, 1.5),
        ),
      ),
    );
  }
}
