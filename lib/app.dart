import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'data/categories.dart';
import 'io/file_service.dart';
import 'state/style_controller.dart';
import 'theme/tokens.dart';
import 'widgets/background.dart';
import 'widgets/category_panel.dart';
import 'widgets/cylinder.dart';
import 'widgets/flat_icon.dart';
import 'widgets/glass_panel.dart';
import 'widgets/overview_map.dart';
import 'widgets/title_bar.dart';
import 'widgets/tools_dialog.dart';

class OsmEditorApp extends StatelessWidget {
  const OsmEditorApp({super.key, this.style, this.fileService});

  /// Injectable for tests; created internally when null.
  final StyleController? style;
  final FileService? fileService;

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        if (style != null)
          ChangeNotifierProvider<StyleController>.value(value: style!)
        else
          ChangeNotifierProvider<StyleController>(
              create: (_) => StyleController()),
        Provider<FileService>.value(
            value: fileService ?? const PlatformFileService()),
      ],
      child: MaterialApp(
        title: 'Osm Editor',
        debugShowCheckedModeBanner: false,
        // ← / → turn the cylinder, so they must not also move keyboard focus
        // (which could land in a hex field and swallow the next key press).
        shortcuts: {
          for (final e in WidgetsApp.defaultShortcuts.entries)
            if (!(e.value is DirectionalFocusIntent &&
                ((e.value as DirectionalFocusIntent).direction ==
                        TraversalDirection.left ||
                    (e.value as DirectionalFocusIntent).direction ==
                        TraversalDirection.right)))
              e.key: e.value,
        },
        theme: ThemeData(
          useMaterial3: true,
          brightness: Brightness.dark,
          colorScheme: ColorScheme.fromSeed(
              seedColor: Tokens.terracotta, brightness: Brightness.dark),
          textSelectionTheme: TextSelectionThemeData(
            cursorColor: Tokens.fg,
            selectionColor: Tokens.sand.withValues(alpha: 0.4),
            selectionHandleColor: Tokens.sand,
          ),
        ),
        home: const HomeScreen(),
      ),
    );
  }
}

/// Mobile layout when the screen is ≤ 768 px wide or the device is a
/// touch-first platform (the prototype's `hover: none and pointer: coarse`).
bool useMobileLayout(double width) =>
    width <= 768 ||
    defaultTargetPlatform == TargetPlatform.android ||
    defaultTargetPlatform == TargetPlatform.iOS;

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => HomeScreenState();
}

class HomeScreenState extends State<HomeScreen> with TickerProviderStateMixin {
  late final CylinderController cylinder =
      CylinderController(vsync: this, count: categories.length);

  bool? _mobile;
  bool _routeIsCurrent = true;
  bool _showPrev = false;
  bool _showNext = false;
  bool _peekHover = false;

  // panel widgets, rebuilt only when the layout or corner radius changes
  double? _facesRadius;
  bool? _facesMobile;
  List<Widget> _faces = const [];
  List<Widget> _mirrorFaces = const [];

  /// True when the mobile layout (overview as panel 0) is showing.
  bool get isMobile => _mobile ?? false;

  @override
  void initState() {
    super.initState();
    HardwareKeyboard.instance.addHandler(_onKey);
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_onKey);
    cylinder.dispose();
    super.dispose();
  }

  /// A / ← previous, D / → next. Ignored while typing in a field, while a
  /// dialog is open, and when Ctrl / Cmd / Alt is held.
  bool _onKey(KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return false;
    if (!mounted || !_routeIsCurrent) return false;
    final keys = HardwareKeyboard.instance;
    if (keys.isControlPressed || keys.isMetaPressed || keys.isAltPressed) {
      return false;
    }
    final focused = FocusManager.instance.primaryFocus?.context;
    if (focused != null &&
        focused.findAncestorWidgetOfExactType<EditableText>() != null) {
      return false;
    }
    final key = event.logicalKey;
    if (key == LogicalKeyboardKey.arrowLeft || key == LogicalKeyboardKey.keyA) {
      cylinder.go(-1);
      return true;
    }
    if (key == LogicalKeyboardKey.arrowRight ||
        key == LogicalKeyboardKey.keyD) {
      cylinder.go(1);
      return true;
    }
    return false;
  }

  void _openTools() => showToolsDialog(context, mobile: isMobile);

  void _syncLayout(bool mobile) {
    if (_mobile == mobile) return;
    final wasMobile = _mobile;
    _mobile = mobile;
    final count = categories.length + (mobile ? 1 : 0);
    // keep the same category in front when the layout switches
    var panel = cylinder.current;
    if (wasMobile == false && mobile) panel += 1;
    if (wasMobile == true && !mobile) panel = math.max(0, panel - 1);
    if (wasMobile == null) panel = 0;
    cylinder.jumpTo(panel, count: count);
  }

  void _syncFaces(bool mobile, double radius) {
    if (_facesMobile == mobile && _facesRadius == radius) return;
    _facesMobile = mobile;
    _facesRadius = radius;
    _faces = [
      if (mobile)
        _OverviewFrame(
          key: const ValueKey('overview-face'),
          radius: radius,
          shadow: OuterShadow.panel,
          child: const OverviewMap(key: ValueKey('overview-map'), mobile: true),
        ),
      for (final cat in categories)
        CategoryPanel(
            key: ValueKey('panel-${cat.num}'), category: cat, radius: radius),
    ];
    _mirrorFaces = mobile
        ? const []
        : [
            for (final cat in categories)
              CategoryPanel(
                key: ValueKey('mirror-panel-${cat.num}'),
                category: cat,
                radius: radius,
                interactive: false,
              ),
          ];
  }

  void _onHover(Offset position, double width, bool mobile) {
    // arrows fade in only when the cursor nears that side (desktop)
    final x = position.dx / width;
    final prev = !mobile && x < 0.08;
    final next = !mobile && x > 1 - 0.22;
    if (prev != _showPrev || next != _showNext) {
      setState(() {
        _showPrev = prev;
        _showNext = next;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    _routeIsCurrent = ModalRoute.of(context)?.isCurrent ?? true;
    return Scaffold(
      backgroundColor: Tokens.umber,
      resizeToAvoidBottomInset: false,
      body: LayoutBuilder(builder: (context, constraints) {
        final size = constraints.biggest;
        if (size.isEmpty) return const SizedBox.shrink();
        final mobile = useMobileLayout(size.width);
        final radius = Tokens.panelRadius(size.width);
        _syncLayout(mobile);
        _syncFaces(mobile, radius);

        return MouseRegion(
          onExit: (_) {
            if (_showPrev || _showNext) {
              setState(() => _showPrev = _showNext = false);
            }
          },
          child: Listener(
            onPointerHover: (e) => _onHover(e.position, size.width, mobile),
            child: DefaultTextStyle.merge(
              style: const TextStyle(color: Tokens.fg),
              child: Stack(
                fit: StackFit.expand,
                clipBehavior: Clip.hardEdge,
                children: [
                  const EarthBackground(),
                  ...mobile
                      ? _mobileLayers(size, radius)
                      : _desktopLayers(size, radius),
                ],
              ),
            ),
          ),
        );
      }),
    );
  }

  /// Room around a panel for its drop shadow (0 20px 50px), so the shadow
  /// stays in the picture taken of the panel while the cylinder turns.
  static const double _panelBleed = 80;

  /// Mobile: gap between the top of the screen (below the status bar) and
  /// the panel; just enough to clear the title and the menu button.
  static const double _mobilePanelTop = 58;

  double _perspective(Size size) => 1.4 * math.max(size.width, size.height);

  List<Widget> _chrome(Size size, bool mobile) {
    final safeTop = MediaQuery.paddingOf(context).top;
    return [
      Positioned(
        left: mobile ? 14 : 16,
        top: safeTop + (mobile ? 11 : 13),
        child: AppTitle(
          fontSize: (size.width * 0.015).clamp(16.0, 20.0),
          onBrush: _openTools,
        ),
      ),
      Positioned(
        right: mobile ? 10 : 12,
        top: safeTop + (mobile ? 0 : 2),
        child: FlatIconButton(
          key: const ValueKey('tools-button'),
          paths: IconPaths.hamburger,
          semanticLabel: 'Menu',
          iconSize: 30,
          width: mobile ? 46 : 48,
          height: mobile ? 46 : 48,
          onPressed: _openTools,
        ),
      ),
    ];
  }

  // ---------------------------------------------------------------- mobile

  List<Widget> _mobileLayers(Size size, double radius) {
    // panel: 72 % of the width; it starts just below the title bar and runs
    // down to 4 % of the height above the bottom edge
    final safe = MediaQuery.paddingOf(context);
    final w = size.width * 0.72;
    final panelTop = safe.top + _mobilePanelTop;
    final h = math.max(
        size.height - panelTop - size.height * 0.04 - safe.bottom, 120.0);
    final faceRect = Rect.fromLTWH((size.width - w) / 2, panelTop, w, h);
    final style = context.read<StyleController>();
    return [
      Positioned.fill(
        child: CylinderGestures(
          controller: cylinder,
          faceWidth: w,
          child: CylinderView(
            controller: cylinder,
            faces: _faces,
            faceRect: faceRect,
            perspective: _perspective(size),
            bleed: _panelBleed,
            contentChanges: style,
            // panel 0 is the overview map, which shows every colour
            faceVersion: (i) => i == 0
                ? style.revision
                : style.categorySignature(categories[i - 1].num),
          ),
        ),
      ),
      ..._chrome(size, true),
    ];
  }

  // --------------------------------------------------------------- desktop

  List<Widget> _desktopLayers(Size size, double radius) {
    final style = context.read<StyleController>();
    final W = size.width, H = size.height;
    final ovLeft = 0.07 * W, ovW = 0.39 * W, gap = 0.01 * W;
    final top = 0.05 * H, faceH = 0.90 * H;
    final faceW = math.min(0.34 * W, 0.62 * H);
    // The clip edge sits 64 px under the opaque overview, so panels swiped
    // to the left slide behind it instead of being cut off in the gap.
    const tuck = 64.0;
    final stageLeft = ovLeft + tuck;
    final persp = _perspective(size);

    return [
      // Left peek: a mirror of the cylinder, viewed as if its front panel
      // sat where the overview starts. Only the strip left of the overview
      // (plus 64 px under it) is visible.
      Positioned(
        left: 0,
        top: 0,
        bottom: 0,
        width: stageLeft,
        child: ClipRect(
          child: MouseRegion(
            cursor: SystemMouseCursors.click,
            onEnter: (_) => setState(() => _peekHover = true),
            onExit: (_) => setState(() => _peekHover = false),
            child: GestureDetector(
              key: const ValueKey('left-peek'),
              behavior: HitTestBehavior.opaque,
              onTap: () => cylinder.go(-1),
              child: ExcludeSemantics(
                child: CylinderView(
                  controller: cylinder,
                  faces: _mirrorFaces,
                  faceRect: Rect.fromLTWH(ovLeft, top, faceW, faceH),
                  perspective: persp,
                  mirror: true,
                  mirrorOpacity: _peekHover ? 0.72 : 0.6,
                  contentChanges: style,
                  faceVersion: (i) =>
                      style.categorySignature(categories[i].num),
                ),
              ),
            ),
          ),
        ),
      ),

      // The real cylinder, right of the overview.
      Positioned(
        left: stageLeft,
        top: 0,
        right: 0,
        bottom: 0,
        child: ClipRect(
          child: CylinderGestures(
            controller: cylinder,
            faceWidth: faceW,
            child: CylinderView(
              controller: cylinder,
              faces: _faces,
              faceRect: Rect.fromLTWH(
                  ovLeft + ovW + gap - stageLeft, top, faceW, faceH),
              perspective: persp,
              hideLeftAtRest: true,
              bleed: _panelBleed,
              contentChanges: style,
              faceVersion: (i) => style.categorySignature(categories[i].num),
            ),
          ),
        ),
      ),

      // Fixed overview map; never rotates.
      Positioned(
        left: ovLeft,
        top: top,
        width: ovW,
        height: faceH,
        child: _OverviewFrame(
          key: const ValueKey('overview-fixed'),
          radius: radius,
          shadow: OuterShadow.overview,
          child:
              const OverviewMap(key: ValueKey('overview-map'), mobile: false),
        ),
      ),

      ..._chrome(size, false),

      // Prev / next arrows, shown only when the cursor nears that edge.
      _arrow(
        key: const ValueKey('prev-arrow'),
        left: 4,
        show: _showPrev,
        paths: IconPaths.chevronLeft,
        label: 'Previous',
        onPressed: () => cylinder.go(-1),
      ),
      _arrow(
        key: const ValueKey('next-arrow'),
        right: 16,
        show: _showNext,
        paths: IconPaths.chevronRight,
        label: 'Next',
        onPressed: () => cylinder.go(1),
      ),
    ];
  }

  Widget _arrow({
    required Key key,
    double? left,
    double? right,
    required bool show,
    required List<String> paths,
    required String label,
    required VoidCallback onPressed,
  }) {
    return Positioned(
      left: left,
      right: right,
      top: 0,
      bottom: 0,
      child: Center(
        child: IgnorePointer(
          ignoring: !show,
          child: AnimatedOpacity(
            opacity: show ? 1 : 0,
            duration: const Duration(milliseconds: 250),
            child: FlatIconButton(
              key: key,
              paths: paths,
              semanticLabel: label,
              iconSize: 34,
              width: 56,
              height: 72,
              strokeWidth: 3.6,
              onPressed: onPressed,
            ),
          ),
        ),
      ),
    );
  }
}

/// Opaque rounded frame around the overview map.
class _OverviewFrame extends StatelessWidget {
  const _OverviewFrame({
    super.key,
    required this.radius,
    required this.shadow,
    required this.child,
  });

  final double radius;
  final OuterShadow shadow;
  final Widget child;

  @override
  Widget build(BuildContext context) => GlassPanel(
        radius: radius,
        color: Tokens.mapLand,
        shadow: shadow,
        child: child,
      );
}
