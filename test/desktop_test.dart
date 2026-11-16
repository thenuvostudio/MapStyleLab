import 'package:flex_color_picker/flex_color_picker.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/widgets/overview_map.dart';

import 'helpers.dart';

final desktop = TargetPlatformVariant.only(TargetPlatform.macOS);

Future<TestGesture> mouseAt(WidgetTester tester, Offset at) async {
  final g = await tester.createGesture(kind: PointerDeviceKind.mouse);
  await g.addPointer(location: at);
  addTearDown(g.removePointer);
  await tester.pump();
  return g;
}

double arrowOpacity(WidgetTester tester, String key) => tester
    .widget<AnimatedOpacity>(
        find.ancestor(of: k(key), matching: find.byType(AnimatedOpacity)).first)
    .opacity;

void main() {
  testWidgets('desktop layout: fixed overview, 17 panels, left peek', (tester) async {
    await pumpApp(tester, size: desktopSize);
    final h = home(tester);
    expect(h.isMobile, isFalse);
    expect(h.cylinder.count, 17);
    expect(h.cylinder.current, 0);
    expect(k('overview-fixed'), findsOneWidget);
    expect(k('overview-face'), findsNothing);
    expect(k('app-title'), findsOneWidget);
    expect(k('tools-button'), findsOneWidget);
    expect(k('panel-1'), findsOneWidget);
    expect(k('panel-2'), findsOneWidget); // next panel peeks in on the right
    // previous panel: only as the mirror left of the overview; the real one
    // (under the overview) is hidden at rest
    expect(k('mirror-panel-17'), findsOneWidget);
    expect(k('panel-17'), findsNothing);
    expect(find.text('3 colours'), findsWidgets);
    expect(find.text('© OpenStreetMap contributors'), findsWidgets);

    // geometry from the spec
    final ov = tester.getRect(k('overview-fixed'));
    expect(ov.left, closeTo(0.07 * 1400, 0.01));
    expect(ov.width, closeTo(0.39 * 1400, 0.01));
    expect(ov.top, closeTo(45, 0.01));
    expect(ov.height, closeTo(810, 0.01));
    final panel = tester.getRect(k('panel-1'));
    expect(panel.width, closeTo(476, 0.01)); // min(34 % w, 62 % h)
    expect(panel.height, closeTo(810, 0.01));
    expect(panel.left, closeTo(ov.right + 14, 0.01)); // 1 % gap
  }, variant: desktop);

  testWidgets('A / ← previous, D / → next, looping forever', (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(c.current, 2);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyA);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(c.current, 16);
    expect(c.index, -1);
    expect(c.position, -1);
    expect(k('panel-17'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.pumpAndSettle();
    expect(c.current, 0);
  }, variant: desktop);

  testWidgets('snap animation takes 600 ms and shows left panels while turning',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(c.moving, isTrue);
    expect(c.position, inExclusiveRange(0, 1));
    expect(k('panel-17'), findsOneWidget); // left half visible while turning
    await tester.pump(const Duration(milliseconds: 301));
    await tester.pump();
    expect(c.moving, isFalse);
    expect(c.position, 1);
    expect(k('panel-17'), findsNothing);
    expect(k('panel-1'), findsNothing); // now on the hidden left half
    expect(k('mirror-panel-1'), findsOneWidget);
  }, variant: desktop);

  testWidgets('keys are ignored with Ctrl / Cmd / Alt and while typing', (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    for (final mod in [
      LogicalKeyboardKey.controlLeft,
      LogicalKeyboardKey.metaLeft,
      LogicalKeyboardKey.altLeft
    ]) {
      await tester.sendKeyDownEvent(mod);
      await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
      await tester.sendKeyUpEvent(mod);
    }
    await tester.pumpAndSettle();
    expect(c.current, 0);

    await tester.tap(k('hex-1-land'));
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(c.current, 0);
  }, variant: desktop);

  testWidgets('drag snaps to the nearest panel; a flick moves one', (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    // one step = 0.9 panel widths = 428 px
    await tester.drag(k('preview-1'), const Offset(-300, 0));
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.drag(k('preview-2'), const Offset(300, 0));
    await tester.pumpAndSettle();
    expect(c.current, 0);
    // short slow drag: stays
    await tester.timedDrag(
        k('preview-1'), const Offset(-90, 0), const Duration(seconds: 2));
    await tester.pumpAndSettle();
    expect(c.current, 0);
    // short fast flick: moves one panel in the flick direction
    await tester.fling(k('preview-1'), const Offset(-90, 0), 1500);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.fling(k('preview-2'), const Offset(90, 0), 1500);
    await tester.pumpAndSettle();
    expect(c.current, 0);
    // a long drag crosses several panels
    await tester.drag(k('preview-1'), const Offset(-900, 0));
    await tester.pumpAndSettle();
    expect(c.current, 2);
  }, variant: desktop);

  testWidgets('a drag never starts on a colour row; vertical drags scroll',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    await tester.drag(inPanel(1, 'Land background'), const Offset(-400, 0));
    await tester.pumpAndSettle();
    expect(c.current, 0);
    await tester.drag(k('hex-1-residential'), const Offset(-400, 0));
    await tester.pumpAndSettle();
    expect(c.current, 0);

    c.jumpTo(2); // Nature: 14 colours, needs scrolling
    await tester.pumpAndSettle();
    final before = tester.getTopLeft(inPanel(3, 'Forest / wood')).dy;
    await tester.drag(inPanel(3, 'Forest / wood'), const Offset(0, -70));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(inPanel(3, 'Forest / wood')).dy, lessThan(before - 30));
    expect(c.current, 2);
  }, variant: desktop);

  testWidgets('arrows appear only near their edge and turn the cylinder',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    final mouse = await mouseAt(tester, const Offset(700, 450));
    await tester.pumpAndSettle();
    expect(arrowOpacity(tester, 'prev-arrow'), 0);
    expect(arrowOpacity(tester, 'next-arrow'), 0);
    await tester.tap(k('next-arrow'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(c.current, 0); // hidden arrows ignore input

    await mouse.moveTo(const Offset(1400 * 0.80, 450)); // right 22 %
    await tester.pumpAndSettle();
    expect(arrowOpacity(tester, 'next-arrow'), 1);
    expect(arrowOpacity(tester, 'prev-arrow'), 0);
    await tester.tap(k('next-arrow'));
    await tester.pumpAndSettle();
    expect(c.current, 1);

    await mouse.moveTo(const Offset(1400 * 0.10, 450)); // not yet in the left 8 %
    await tester.pumpAndSettle();
    expect(arrowOpacity(tester, 'prev-arrow'), 0);
    await mouse.moveTo(const Offset(1400 * 0.05, 450));
    await tester.pumpAndSettle();
    expect(arrowOpacity(tester, 'prev-arrow'), 1);
    expect(arrowOpacity(tester, 'next-arrow'), 0);
    await tester.tap(k('prev-arrow'));
    await tester.pumpAndSettle();
    expect(c.current, 0);
  }, variant: desktop);

  testWidgets('clicking the left peek goes to the previous panel', (tester) async {
    await pumpApp(tester, size: desktopSize);
    await tester.tapAt(const Offset(60, 700));
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 16);
  }, variant: desktop);

  testWidgets('hex field: valid input applies live, invalid is ignored, blur restores',
      (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    await tester.enterText(k('hex-1-land'), '112233'); // without #
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0x112233));
    await tester.enterText(k('hex-1-land'), '#AABBCC');
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0xAABBCC));
    await tester.enterText(k('hex-1-land'), '#12');
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0xAABBCC));
    expect(tester.widget<EditableText>(find.descendant(
        of: k('hex-1-land'), matching: find.byType(EditableText))).controller.text, '#12');

    FocusManager.instance.primaryFocus!.unfocus();
    await tester.pumpAndSettle();
    expect(find.descendant(of: k('hex-1-land'), matching: find.text('#aabbcc')),
        findsOneWidget);
    // the overview (which uses all colours) saw the same revision
    expect(style.dirty, isTrue);
  }, variant: desktop);

  testWidgets('edits repaint the panel preview and the overview map', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    final before = previewPainter(tester, 1).revision;
    expect(previewPainter(tester, 1).resolve('land'), rgb(0xF2EFE9));
    await tester.enterText(k('hex-1-land'), '#010203');
    await tester.pump();
    final p = previewPainter(tester, 1);
    expect(p.revision, greaterThan(before));
    expect(p.resolve('land'), rgb(0x010203));
    final ov = tester
        .widget<CustomPaint>(find
            .descendant(of: k('overview-map'), matching: find.byType(CustomPaint))
            .first)
        .painter! as dynamic;
    expect(ov.revision, style.revision);
    expect(ov.resolve('1.land'), rgb(0x010203));
  }, variant: desktop);

  testWidgets('Reset to defaults restores the category', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    style.setColor(1, 'land', rgb(0x000000));
    style.setColor(1, 'rural', rgb(0x000001));
    style.setColor(2, 'water', rgb(0x000002));
    await tester.pump();
    await tester.ensureVisible(k('reset-1'));
    await tester.pumpAndSettle();
    await tester.tap(k('reset-1'));
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0xF2EFE9));
    expect(style.colorOf(1, 'rural'), rgb(0xE9E4D8));
    expect(style.colorOf(2, 'water'), rgb(0x000002));
    expect(find.descendant(of: k('hex-1-land'), matching: find.text('#f2efe9')),
        findsOneWidget);
  }, variant: desktop);

  testWidgets('the swatch opens a colour picker', (tester) async {
    await pumpApp(tester, size: desktopSize);
    await tester.tap(k('swatch-1-land'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsOneWidget);
    // keys do not turn the cylinder while the picker is open
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 0);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsNothing);
  }, variant: desktop);

  testWidgets('hovering or focusing a row highlights its map feature', (tester) async {
    await pumpApp(tester, size: desktopSize);
    expect(previewPainter(tester, 1).highlight, isNull);
    final mouse = await mouseAt(tester, tester.getCenter(inPanel(1, 'Residential')));
    await tester.pumpAndSettle();
    expect(previewPainter(tester, 1).highlight, 'residential');
    await mouse.moveTo(tester.getCenter(k('preview-1')));
    await tester.pumpAndSettle();
    expect(previewPainter(tester, 1).highlight, isNull);

    await tester.tap(k('hex-1-rural'));
    await tester.pumpAndSettle();
    expect(previewPainter(tester, 1).highlight, 'rural');
    FocusManager.instance.primaryFocus!.unfocus();
    await tester.pumpAndSettle();
    expect(previewPainter(tester, 1).highlight, isNull);
  }, variant: desktop);

  testWidgets('Roads: Standard / Low zoom keep separate values', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    home(tester).cylinder.jumpTo(7);
    await tester.pumpAndSettle();
    expect(find.textContaining('Roads (fill)', findRichText: true), findsWidgets);
    expect(previewPainter(tester, 8).roadScale, 1);
    expect(find.descendant(of: k('hex-8-motorway'), matching: find.text('#e892a2')),
        findsOneWidget);

    await tester.tap(k('variant-8-1'));
    await tester.pumpAndSettle();
    expect(style.variantOf(8), 1);
    expect(previewPainter(tester, 8).roadScale, 0.55);
    expect(find.descendant(of: k('hex-8-motorway'), matching: find.text('#e66e89')),
        findsOneWidget);
    await tester.enterText(k('hex-8-motorway'), '#000000');
    await tester.pump();
    expect(style.colorOf(8, 'motorway', lowZoom: true), rgb(0x000000));
    expect(style.colorOf(8, 'motorway'), rgb(0xE892A2));
    FocusManager.instance.primaryFocus!.unfocus();

    await tester.tap(k('variant-8-0'));
    await tester.pumpAndSettle();
    expect(previewPainter(tester, 8).roadScale, 1);
    expect(find.descendant(of: k('hex-8-motorway'), matching: find.text('#e892a2')),
        findsOneWidget);
    // other categories have no segmented control
    expect(k('variant-9-0'), findsNothing);
  }, variant: desktop);

  testWidgets('overview: zoom buttons, wheel, pan; never turns the cylinder',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final map = tester.state<OverviewMapState>(k('overview-map'));
    final fit = map.viewBox;
    // fitted: the whole 400 x 560 design is visible and centred
    // (this view is narrower than the design, so the width is matched)
    expect(fit.width, closeTo(400, 1e-6));
    expect(fit.height, greaterThanOrEqualTo(560));
    expect(fit.center.dx, closeTo(200, 1e-6));
    expect(fit.center.dy, closeTo(280, 1e-6));

    await tester.tap(k('zoom-in'));
    await tester.pump();
    expect(map.viewBox.width, closeTo(fit.width / 1.3, 1e-6));
    expect(map.viewBox.center.dx, closeTo(fit.center.dx, 1e-6));
    await tester.tap(k('zoom-out'));
    await tester.tap(k('zoom-out'));
    await tester.pump();
    expect(map.viewBox.width, closeTo(fit.width * 1.3, 1e-6));
    for (var i = 0; i < 20; i++) {
      await tester.tap(k('zoom-in'));
    }
    await tester.pump();
    expect(map.viewBox.width, closeTo(fit.width / 4, 1e-6)); // clamped
    for (var i = 0; i < 20; i++) {
      await tester.tap(k('zoom-out'));
    }
    await tester.pump();
    expect(map.viewBox.width, closeTo(fit.width * 1.6, 1e-6)); // clamped
    await tester.tap(k('zoom-reset'));
    await tester.pump();
    expect(map.viewBox, fit);

    // mouse wheel zooms around the cursor
    final at = tester.getCenter(k('overview-map')) + const Offset(100, 50);
    final pointer = TestPointer(9, PointerDeviceKind.mouse);
    pointer.hover(at);
    await tester.sendEventToBinding(pointer.scroll(const Offset(0, -40)));
    await tester.pump();
    expect(map.viewBox.width, closeTo(fit.width / 1.15, 1e-6));
    await tester.tap(k('zoom-reset'));
    await tester.pump();

    // dragging pans the map and leaves the cylinder alone
    await tester.drag(k('overview-map'), const Offset(-120, 40));
    await tester.pumpAndSettle();
    expect(map.viewBox.left, greaterThan(fit.left));
    expect(map.viewBox.top, lessThan(fit.top));
    expect(map.viewBox.width, closeTo(fit.width, 1e-6));
    expect(map.viewBox.height, closeTo(fit.height, 1e-6));
    expect(home(tester).cylinder.current, 0);
  }, variant: desktop);

  testWidgets('only the front panel is interactive', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    // panel 2 peeks in on the right; its controls must not react
    final hex = k('hex-2-water');
    if (hex.evaluate().isNotEmpty) {
      await tester.tap(hex, warnIfMissed: false);
      await tester.pump();
      expect(FocusManager.instance.primaryFocus?.context
              ?.findAncestorWidgetOfExactType<EditableText>(), isNull);
    }
    expect(style.dirty, isFalse);
  }, variant: desktop);

  testWidgets('resizing to a narrow window switches to the mobile layout and back',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final h = home(tester);
    h.cylinder.jumpTo(3); // category 04
    await tester.pumpAndSettle();
    await setScreen(tester, const Size(700, 900));
    await tester.pumpAndSettle();
    expect(h.isMobile, isTrue);
    expect(h.cylinder.count, 18);
    expect(h.cylinder.current, 4); // overview is panel 0 → category 04 is panel 4
    expect(k('overview-fixed'), findsNothing);
    expect(k('prev-arrow'), findsNothing);
    expect(k('panel-4'), findsOneWidget);

    await setScreen(tester, desktopSize);
    await tester.pumpAndSettle();
    expect(h.isMobile, isFalse);
    expect(h.cylinder.count, 17);
    expect(h.cylinder.current, 3);
    expect(k('overview-fixed'), findsOneWidget);
  }, variant: desktop);
}
