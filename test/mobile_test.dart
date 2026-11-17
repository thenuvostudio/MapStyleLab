import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/widgets/overview_map.dart';

import 'helpers.dart';

final mobile = TargetPlatformVariant.only(TargetPlatform.android);

void main() {
  testWidgets('mobile layout: overview is panel 0 of 18, no arrows', (tester) async {
    await pumpApp(tester, size: phoneSize);
    final h = home(tester);
    expect(h.isMobile, isTrue);
    expect(h.cylinder.count, 18);
    expect(h.cylinder.current, 0);
    expect(k('overview-face'), findsOneWidget);
    expect(k('overview-fixed'), findsNothing);
    expect(k('prev-arrow'), findsNothing);
    expect(k('next-arrow'), findsNothing);
    expect(k('left-peek'), findsNothing);
    // neighbours peek in at both edges
    expect(k('panel-1'), findsOneWidget);
    expect(k('panel-17'), findsOneWidget);

    final face = tester.getRect(k('overview-face'));
    expect(face.width, closeTo(0.72 * 390, 0.01));
    // starts just below the title bar, ends 4 % above the bottom edge
    expect(face.top, closeTo(58, 0.01));
    expect(face.bottom, closeTo(844 - 0.04 * 844, 0.01));
    expect(face.center.dx, closeTo(195, 0.01));
  }, variant: mobile);

  testWidgets('a touch platform uses the mobile layout even when wide', (tester) async {
    await pumpApp(tester, size: const Size(1200, 800));
    expect(home(tester).isMobile, isTrue);
  }, variant: mobile);

  testWidgets('at the fitted zoom a swipe on the overview turns the cylinder',
      (tester) async {
    await pumpApp(tester, size: phoneSize);
    final c = home(tester).cylinder;
    final map = tester.state<OverviewMapState>(k('overview-map'));
    final fit = map.viewBox;
    expect(map.capturesDrag, isFalse);
    await tester.drag(k('overview-map'), const Offset(-220, 0));
    await tester.pumpAndSettle();
    expect(c.current, 1);
    expect(map.viewBox, fit);
    expect(k('panel-1'), findsOneWidget);

    await tester.fling(k('preview-1'), const Offset(60, 0), 1200);
    await tester.pumpAndSettle();
    expect(c.current, 0);
    await tester.fling(k('overview-map'), const Offset(60, 0), 1200);
    await tester.pumpAndSettle();
    expect(c.current, 17); // loops to the last category
  }, variant: mobile);

  testWidgets('once zoomed in, dragging pans the map instead', (tester) async {
    await pumpApp(tester, size: phoneSize);
    final c = home(tester).cylinder;
    final map = tester.state<OverviewMapState>(k('overview-map'));
    final fit = map.viewBox;
    await tester.tap(k('zoom-in'));
    await tester.pump();
    expect(map.capturesDrag, isTrue);
    final zoomed = map.viewBox;
    expect(zoomed.width, lessThan(fit.width));

    await tester.drag(k('overview-map'), const Offset(-150, 0));
    await tester.pumpAndSettle();
    expect(c.current, 0);
    expect(map.viewBox.left, greaterThan(zoomed.left));

    await tester.tap(k('zoom-reset'));
    await tester.pump();
    expect(map.viewBox, fit);
    expect(map.capturesDrag, isFalse);
    await tester.drag(k('overview-map'), const Offset(-220, 0));
    await tester.pumpAndSettle();
    expect(c.current, 1);
  }, variant: mobile);

  testWidgets('narrow panels (≤ 300 px) hide the hex field', (tester) async {
    final style = await pumpApp(tester, size: phoneSize);
    home(tester).cylinder.jumpTo(1);
    await tester.pumpAndSettle();
    expect(tester.getSize(k('panel-1')).width, lessThanOrEqualTo(300));
    expect(k('swatch-1-land'), findsOneWidget);
    expect(k('hex-1-land'), findsNothing);
    expect(find.text('Land background'), findsOneWidget);
    await tester.ensureVisible(k('reset-1'));
    await tester.pumpAndSettle();
    style.setColor(1, 'land', rgb(0x123456));
    await tester.tap(k('reset-1'));
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0xF2EFE9));
  }, variant: mobile);

  testWidgets('wider phones / tablets keep the hex field', (tester) async {
    await pumpApp(tester, size: const Size(600, 900));
    home(tester).cylinder.jumpTo(1);
    await tester.pumpAndSettle();
    expect(k('hex-1-land'), findsOneWidget);
  }, variant: mobile);

  testWidgets('vertical swipes scroll the settings, not the cylinder', (tester) async {
    await pumpApp(tester, size: phoneSize);
    final c = home(tester).cylinder;
    c.jumpTo(3); // Nature (panel 0 is the overview)
    await tester.pumpAndSettle();
    final before = tester.getTopLeft(inPanel(3, 'Forest / wood')).dy;
    await tester.drag(inPanel(3, 'Forest / wood'), const Offset(0, -70));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(inPanel(3, 'Forest / wood')).dy, lessThan(before - 30));
    expect(c.current, 3);
  }, variant: mobile);

  testWidgets('every category panel builds on both layouts without errors',
      (tester) async {
    await pumpApp(tester, size: phoneSize);
    final c = home(tester).cylinder;
    for (var i = 0; i < 18; i++) {
      c.jumpTo(i);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      if (i > 0) expect(k('panel-$i'), findsOneWidget);
    }
    await setScreen(tester, const Size(320, 480)); // very small screen
    await tester.pumpAndSettle();
    for (var i = 0; i < 18; i++) {
      c.jumpTo(i);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    }
  }, variant: mobile);

  testWidgets('Tools dialog is full screen on mobile', (tester) async {
    await pumpApp(tester, size: phoneSize);
    await tester.tap(k('tools-button'));
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsOneWidget);
    final card = tester.getRect(find
        .ancestor(of: find.text('Tools'), matching: find.byType(SizedBox))
        .last);
    expect(card.size, phoneSize);
    // swipes behind the dialog do nothing
    await tester.dragFrom(const Offset(300, 600), const Offset(-250, 0));
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 0);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsNothing);
  }, variant: mobile);
}
