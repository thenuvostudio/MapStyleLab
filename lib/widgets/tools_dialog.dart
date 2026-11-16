import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../io/file_service.dart';
import '../state/style_controller.dart';
import '../theme/tokens.dart';
import 'flat_icon.dart';
import 'glass_panel.dart';

/// Opens the Tools dialog: a centred frosted card on desktop, full screen on
/// mobile. Closes with ×, Esc, or a click outside (desktop).
Future<void> showToolsDialog(BuildContext context, {required bool mobile}) {
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: !mobile,
    barrierLabel: 'Close tools',
    barrierColor: const Color(0x5928190F), // rgba(40,25,15,.35)
    transitionDuration: const Duration(milliseconds: 220),
    pageBuilder: (context, _, _) => ToolsDialog(mobile: mobile),
    transitionBuilder: (context, animation, _, child) {
      final t = CurvedAnimation(parent: animation, curve: Tokens.snapCurve);
      return FadeTransition(
        opacity: t,
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.96, end: 1).animate(t),
          child: child,
        ),
      );
    },
  );
}

class ToolsDialog extends StatefulWidget {
  const ToolsDialog({super.key, required this.mobile});
  final bool mobile;

  @override
  State<ToolsDialog> createState() => _ToolsDialogState();
}

class _ToolsDialogState extends State<ToolsDialog> {
  String _status = '';
  bool _busy = false;

  Future<void> _run(Future<String?> Function() action) async {
    if (_busy) return;
    _busy = true;
    try {
      final status = await action();
      if (mounted && status != null) setState(() => _status = status);
    } catch (e) {
      if (mounted) setState(() => _status = 'Something went wrong: $e');
    } finally {
      _busy = false;
    }
  }

  Future<String?> _import() async {
    final files = context.read<FileService>();
    final style = context.read<StyleController>();
    final file = await files.pickXml();
    if (file == null) return null; // cancelled
    try {
      final n = style.importXml(file.name, file.text);
      return 'Imported “${file.name}” ($n colour${n == 1 ? '' : 's'}).';
    } on FormatException {
      return '“${file.name}” is not valid XML.';
    }
  }

  Future<String?> _save() async {
    final files = context.read<FileService>();
    final style = context.read<StyleController>();
    final name = style.fileName;
    final where = await files.saveXml(name, style.exportXml());
    if (where == null) return null; // cancelled
    style.markSaved();
    return 'Saved “$name”.';
  }

  @override
  Widget build(BuildContext context) {
    final mobile = widget.mobile;
    final pad = mobile ? 16.0 : 20.0;

    final body = Column(
      mainAxisSize: mobile ? MainAxisSize.max : MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(pad, 18, pad, 6),
          child: Row(
            children: [
              const Expanded(
                child: Text(
                  'Tools',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.36,
                    color: Tokens.fg,
                  ),
                ),
              ),
              _CloseButton(onTap: () => Navigator.of(context).maybePop()),
            ],
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(pad, 12, pad, mobile ? 24 : 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Option(
                key: const ValueKey('tools-import'),
                icon: IconPaths.import,
                title: 'Import XML',
                subtitle: 'Load colours from an .osm or .xml style file',
                onTap: () => _run(_import),
              ),
              const SizedBox(height: 12),
              _Option(
                key: const ValueKey('tools-save'),
                icon: IconPaths.save,
                title: 'Save XML',
                subtitle: 'Save the current style with your edited colours',
                onTap: () => _run(_save),
              ),
              const SizedBox(height: 12),
              ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 18),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    _status,
                    key: const ValueKey('tools-status'),
                    style: TextStyle(
                        fontSize: 13, color: Tokens.fg.withValues(alpha: .85)),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );

    final card = GlassPanel(
      radius: mobile ? 0 : 20,
      border: !mobile,
      blurSigma: 24,
      gradient: const LinearGradient(
        begin: Alignment(-0.5, -1),
        end: Alignment(0.5, 1),
        // a little more opaque than the prototype's .55 so text stays
        // readable over the panels behind
        colors: [Color(0xCC78553C), Color(0xCC463C28)],
      ),
      shadow: mobile
          ? null
          : const OuterShadow(
              color: Color(0x801E120A), offset: Offset(0, 30), blur: 80),
      child: Material(
        type: MaterialType.transparency,
        child: mobile ? SafeArea(child: body) : body,
      ),
    );

    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.escape): () =>
            Navigator.of(context).maybePop(),
      },
      child: Focus(
        autofocus: true,
        child: Semantics(
          scopesRoute: true,
          namesRoute: true,
          explicitChildNodes: true,
          label: 'Tools',
          child: mobile
              ? SizedBox.expand(child: card)
              : Center(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 420),
                      child: card,
                    ),
                  ),
                ),
        ),
      ),
    );
  }
}

class _CloseButton extends StatefulWidget {
  const _CloseButton({required this.onTap});
  final VoidCallback onTap;

  @override
  State<_CloseButton> createState() => _CloseButtonState();
}

class _CloseButtonState extends State<_CloseButton> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'Close',
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hover = true),
          onExit: (_) => setState(() => _hover = false),
          child: GestureDetector(
            key: const ValueKey('tools-close'),
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: 36,
              height: 36,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Tokens.cream(_hover ? 0.24 : 0.12),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Tokens.cream(0.3)),
              ),
              child: CustomPaint(
                size: const Size.square(16),
                painter: FlatIconPainter(
                  paths: IconPaths.close,
                  color: Tokens.fg,
                  strokeWidth: 2.4,
                  shadow: false,
                ),
              ),
            ),
          ),
        ),
      );
}

class _Option extends StatefulWidget {
  const _Option({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final List<String> icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  State<_Option> createState() => _OptionState();
}

class _OptionState extends State<_Option> {
  bool _hover = false;
  bool _pressed = false;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hover = true),
          onExit: (_) => setState(() => _hover = false),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: widget.onTap,
            onTapDown: (_) => setState(() => _pressed = true),
            onTapUp: (_) => setState(() => _pressed = false),
            onTapCancel: () => setState(() => _pressed = false),
            child: AnimatedScale(
              scale: _pressed ? 0.98 : 1,
              duration: const Duration(milliseconds: 100),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Tokens.cream(_hover ? 0.22 : 0.12),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Tokens.cream(0.3)),
                ),
                child: Row(
                  children: [
                    CustomPaint(
                      size: const Size.square(26),
                      painter: FlatIconPainter(
                        paths: widget.icon,
                        color: Tokens.fg,
                        strokeWidth: 2,
                        shadow: false,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.title,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                              color: Tokens.fg,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            widget.subtitle,
                            style: TextStyle(
                              fontSize: 13,
                              color: Tokens.fg.withValues(alpha: 0.75),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}
