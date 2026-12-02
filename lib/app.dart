import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'data/categories.dart';
import 'io/file_service.dart';
import 'state/pin_controller.dart';
import 'state/style_controller.dart';
import 'theme/tokens.dart';
import 'widgets/background.dart';
import 'widgets/category_panel.dart';
import 'widgets/cylinder.dart';
import 'widgets/desktop_editor.dart';
import 'widgets/edit_cards.dart';
import 'widgets/flat_icon.dart';
import 'widgets/glass_panel.dart';
import 'widgets/overview_map.dart';
import 'widgets/title_bar.dart';
import 'widgets/tools_dialog.dart';

class OsmEditorApp extends StatelessWidget {
  const OsmEditorApp({super.key, this.style, this.pins, this.fileService});

  /// Injectable for tests; created internally when null.
  final StyleController? style;
  final PinController? pins;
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
        if (pins != null)
          ChangeNotifierProvider<PinController>.value(value: pins!)
        else
          ChangeNotifierProvider<PinController>(create: (_) => PinController()),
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
  bool _advanced = false;

  // panel widgets, rebuilt only when the layout, the corner radius or the
  // Advanced settings toggle changes
  double? _facesRadius;
  bool? _facesMobile;
  bool? _facesAdvanced;
  List<Widget> _faces = const [];

  /// True when the mobile layout (overview as panel 0) is showing.
  bool get isMobile => _mobile ?? false;

  /// Desktop: true while Advanced settings is on.
  bool get advanced => _advanced;

  void toggleAdvanced() => setState(() => _advanced = !_advanced);

  /// Desktop: the edit cards don't loop (Pins, Colors).
  void _turn(int delta) => isMobile
      ? cylinder.go(delta)
      : cylinder.goTo(cylinder.index + delta);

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
      _turn(-1);
      return true;
    }
    if (key == LogicalKeyboardKey.arrowRight ||
        key == LogicalKeyboardKey.keyD) {
      _turn(1);
      return true;
    }
    return false;
  }

  void _openTools() => showToolsDialog(context, mobile: isMobile);

  void _syncLayout(bool mobile) {
    if (_mobile == mobile) return;
    final wasMobile = _mobile;
    _mobile = mobile;
    // mobile: the overview + the 17 category panels; desktop: Pins, Colors
    final count = mobile ? categories.length + 1 : 2;
    // the two layouts have different panels: start at the first one
    if (wasMobile != mobile) cylinder.jumpTo(0, count: count);
  }

  void _syncFaces(bool mobile, double radius) {
    if (_facesMobile == mobile &&
        _facesRadius == radius &&
        (mobile || _facesAdvanced == _advanced)) {
      return;
    }
    _facesMobile = mobile;
    _facesRadius = radius;
    _facesAdvanced = _advanced;
    _faces = mobile
        ? [
            _OverviewFrame(
              key: const ValueKey('overview-face'),
              radius: radius,
              shadow: OuterShadow.panel,
              child: const OverviewMap(
                  key: ValueKey('overview-map'), mobile: true),
            ),
            for (final cat in categories)
              CategoryPanel(
                  key: ValueKey('panel-${cat.num}'),
                  category: cat,
                  radius: radius),
          ]
        : [
            PinsCard(
                key: ValueKey(_advanced ? 'card-pins-advanced' : 'card-pins'),
                advanced: _advanced),
            ColorsCard(
                key: ValueKey(
                    _advanced ? 'card-colors-advanced' : 'card-colors'),
                advanced: _advanced),
          ];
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

        return DefaultTextStyle.merge(
          style: const TextStyle(color: Tokens.fg),
          child: Stack(
            fit: StackFit.expand,
            clipBehavior: Clip.hardEdge,
            children: [
              const EarthBackground(),
              if (mobile)
                ..._mobileLayers(size, radius)
              else
                Positioned.fill(
                  child: DesktopEditor(
                    key: const ValueKey('desktop-editor'),
                    cylinder: cylinder,
                    faces: _faces,
                    advanced: _advanced,
                    onToggleAdvanced: toggleAdvanced,
                    onOpenTools: _openTools,
                  ),
                ),
            ],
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
