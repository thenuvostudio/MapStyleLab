import 'package:flex_color_picker/flex_color_picker.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/data/categories.dart';
import 'package:osm_editor/data/pins.dart';
import 'package:osm_editor/state/pin_controller.dart';
import 'package:osm_editor/widgets/desktop_editor.dart';
import 'package:osm_editor/widgets/overview_map.dart';
import 'package:osm_editor/widgets/previews/map_draw.dart' show MapPainter;
import 'package:osm_editor/widgets/previews/overview_features.dart';

import 'helpers.dart';

final desktop = TargetPlatformVariant.only(TargetPlatform.macOS);

Future<void> scrollAt(WidgetTester tester, Offset at, double dy) async {
  final pointer = TestPointer(7, PointerDeviceKind.mouse);
  pointer.hover(at);
  await tester.sendEventToBinding(pointer.scroll(Offset(0, dy)));
  await tester.pump();
}

Offset rulerCenter(WidgetTester tester) => tester.getCenter(k('ruler'));

OverviewMapState mapState(WidgetTester tester) =>
    tester.state<OverviewMapState>(k('overview-map'));

MapPainter mapPainter(WidgetTester tester) => tester
    .widget<CustomPaint>(find
        .descendant(of: k('overview-map'), matching: find.byType(CustomPaint))
        .first)
    .painter! as MapPainter;

/// True when some pin of [pinCategory] is drawn on the overview map.
bool mapShows(WidgetTester tester, String pinCategory) {
  final drawn = mapPainter(tester).features.toSet();
  return overviewPins
      .any((p) => p.category == pinCategory && drawn.contains(p.icon));
}

void main() {
  testWidgets('desktop layout: map 40 %, drag bar, edit side with ruler',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final h = home(tester);
    expect(h.isMobile, isFalse);
    expect(h.advanced, isFalse);
    expect(h.cylinder.count, 2);
    expect(h.cylinder.current, 0);

    // left : right = 4 : 6, no border or padding around the map
    final map = tester.getRect(k('overview-map'));
    expect(map.left, 0);
    expect(map.top, 0);
    expect(map.width, closeTo(0.4 * 1400, 0.01));
    expect(map.height, 900);
    final bar = tester.getRect(k('split-bar'));
    expect(bar.left, closeTo(map.right, 0.01));
    expect(bar.width, DesktopEditor.barWidth);

    // the edit card fills the rest edge to edge
    final card = tester.getRect(k('card-pins'));
    expect(card.left, closeTo(bar.right, 0.01));
    expect(card.right, closeTo(1400, 0.01));
    expect(card.top, 0);
    expect(card.height, 900);
    expect(k('card-colors'), findsNothing); // no peek at rest
    expect(k('overview-face'), findsNothing);
    expect(k('panel-1'), findsNothing);

    // ruler along the bottom of the edit side only
    final ruler = tester.getRect(k('ruler'));
    expect(ruler.left, closeTo(bar.right, 0.01));
    expect(ruler.right, 1400);
    expect(ruler.bottom, 900);
    expect(find.text('PINS'), findsOneWidget);
    expect(find.text('COLORS'), findsOneWidget);

    expect(k('app-title'), findsOneWidget);
    expect(k('tools-button'), findsOneWidget);
    expect(k('advanced-button'), findsOneWidget);
    expect(find.text('BASIC SETTINGS'), findsOneWidget);

    // zoom control at the middle of the map's left edge
    final zoom = tester.getRect(k('zoom-control'));
    expect(zoom.left, closeTo(10, 0.01));
    expect(zoom.center.dy, closeTo(450, 0.5));
    expect(find.text('z16'), findsOneWidget);
  }, variant: desktop);

  testWidgets('the ruler switches cards: scroll, click a tick, keys; no loop',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    await scrollAt(tester, rulerCenter(tester), 60);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    expect(k('card-colors'), findsOneWidget);
    // past the last stop: stays
    await scrollAt(tester, rulerCenter(tester), 120);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    expect(c.index, 1);
    // a small scroll is not a step yet
    await scrollAt(tester, rulerCenter(tester), -40);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await scrollAt(tester, rulerCenter(tester), -30);
    await tester.pumpAndSettle();
    expect(c.current, 0);

    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.tap(k('ruler-tick-0'));
    await tester.pumpAndSettle();
    expect(c.current, 0);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(c.index, 0); // no loop
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(c.index, 1);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyA);
    await tester.pumpAndSettle();
    expect(c.current, 0);
  }, variant: desktop);

  testWidgets('mid-turn the edit side pulls back and the other card peeks in',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final c = home(tester).cylinder;
    double scale() {
      final t = tester.widget<Transform>(find
          .ancestor(of: k('edit-cylinder'), matching: find.byType(Transform))
          .first);
      return t.transform.storage[0]; // x scale
    }

    expect(scale(), 1);
    c.goTo(1);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 120));
    expect(c.moving, isTrue);
    expect(scale(), lessThan(0.97));
    expect(k('card-pins'), findsOneWidget);
    expect(k('card-colors'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(scale(), 1);
    expect(k('card-pins'), findsNothing);
    expect(k('card-colors'), findsOneWidget);
  }, variant: desktop);

  testWidgets('Advanced settings toggles the advanced cards', (tester) async {
    await pumpApp(tester, size: desktopSize);
    final h = home(tester);
    expect(find.text('10 of 10 shown'), findsNothing); // counts on hover only
    await tester.tap(k('advanced-button'));
    await tester.pumpAndSettle();
    expect(h.advanced, isTrue);
    expect(k('card-pins-advanced'), findsOneWidget);
    expect(find.text('ADVANCED SETTINGS'), findsOneWidget);
    expect(k('pin-group-food'), findsOneWidget);
    expect(h.cylinder.current, 0); // still on Pins

    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();
    expect(k('card-colors-advanced'), findsOneWidget);
    // one card for all 17 groups of colours
    expect(k('color-group-1'), findsOneWidget);
    expect(k('panel-1'), findsNothing);

    await tester.tap(k('advanced-button'));
    await tester.pumpAndSettle();
    expect(h.advanced, isFalse);
    expect(k('card-colors'), findsOneWidget);
    expect(h.cylinder.current, 1);
  }, variant: desktop);

  testWidgets('basic Pins: category toggle and zoom move every pin type',
      (tester) async {
    final pins = PinController();
    await pumpApp(tester, size: desktopSize, pins: pins);
    expect(mapShows(tester, 'food'), isTrue);
    expect(find.text('from z13'), findsWidgets); // food: pubs from z13

    await tester.tap(k('pin-cat-toggle-food'));
    await tester.pump();
    expect(pins.categoryOn('food'), isFalse);
    expect(PinController.typesOf('food').every((t) => !pins.of(t.id).on),
        isTrue);
    expect(mapShows(tester, 'food'), isFalse);
    await tester.tap(k('pin-cat-toggle-food'));
    await tester.pump();
    expect(mapShows(tester, 'food'), isTrue);

    // + moves the whole category later: after four steps no food pin
    // starts by the map's z16 any more
    for (var i = 0; i < 4; i++) {
      await tester.tap(find.descendant(
          of: k('pin-cat-zoom-food'), matching: find.text('+')));
      await tester.pump();
    }
    expect(pins.categoryZoom('food'), 17);
    expect(pins.of('amenity=cafe').pinZoom, 19);
    expect(pins.of('amenity=cafe').nameZoom, 20);
    expect(mapShows(tester, 'food'), isFalse);
  }, variant: desktop);

  testWidgets('advanced Pins: eye hides a group and collapses it; group by zoom',
      (tester) async {
    final pins = PinController();
    await pumpApp(tester, size: desktopSize, pins: pins);
    await tester.tap(k('advanced-button'));
    await tester.pumpAndSettle();

    expect(k('pin-row-amenity=cafe'), findsOneWidget); // Food is open
    expect(find.text('6/6 shown'), findsOneWidget);
    await tester.tap(k('pin-eye-food'));
    await tester.pump();
    expect(find.text('0/6 shown'), findsOneWidget);
    expect(pins.categoryOn('food'), isFalse);
    await tester.pump(const Duration(milliseconds: 120));
    expect(k('pin-row-amenity=cafe'), findsOneWidget); // still sliding shut
    await tester.pumpAndSettle();
    expect(k('pin-row-amenity=cafe'), findsNothing); // collapsed
    await tester.tap(k('pin-eye-food'));
    await tester.pumpAndSettle();
    expect(find.text('6/6 shown'), findsOneWidget);
    expect(k('pin-row-amenity=cafe'), findsNothing); // stays collapsed

    // the header opens it again
    await tester.tap(find.text('Food & drink'));
    await tester.pumpAndSettle();
    expect(k('pin-row-amenity=cafe'), findsOneWidget);

    // per type: toggle and the Pin / Name steppers
    await tester.tap(find.descendant(
        of: k('pin-zoom-amenity=cafe'), matching: find.text('−')));
    await tester.pump();
    expect(pins.of('amenity=cafe').pinZoom, 14);
    await tester.tap(find.descendant(
        of: k('name-zoom-amenity=cafe'), matching: find.text('+')));
    await tester.pump();
    expect(pins.of('amenity=cafe').nameZoom, 17);
    await tester.tap(k('pin-toggle-amenity=cafe'));
    await tester.pump();
    expect(pins.of('amenity=cafe').on, isFalse);
    expect(find.text('5/6 shown'), findsOneWidget);

    // group by zoom level
    await tester.tap(k('segment-1'));
    await tester.pumpAndSettle();
    expect(find.text('Pins from zoom 10 · city'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Hidden'), 300,
        scrollable: find
            .descendant(
                of: k('card-pins-advanced'), matching: find.byType(Scrollable))
            .first);
    expect(k('pin-group-z:off'), findsOneWidget);
  }, variant: desktop);

  testWidgets('advanced Colors: search, and the hex code opens the picker',
      (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    await tester.tap(k('advanced-button'));
    await tester.pumpAndSettle();
    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();

    await tester.enterText(k('color-search'), 'motorway');
    await tester.pumpAndSettle();
    expect(k('color-group-8'), findsOneWidget);
    expect(k('color-group-1'), findsNothing);
    expect(k('color-8.motorway'), findsOneWidget);
    expect(k('color-8.primary'), findsNothing);
    await tester.enterText(k('color-search'), '');
    await tester.pumpAndSettle();
    expect(k('color-group-1'), findsOneWidget);

    await tester.tap(k('hex-1.land'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsOneWidget);
    // keys do not turn the cylinder while the picker is open
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 1);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsNothing);
    expect(style.dirty, isFalse);
  }, variant: desktop);

  testWidgets('basic Colors edit the style', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();
    expect(find.text('Minor roads'), findsOneWidget);
    style.setColor(8, 'motorway', rgb(0x123456));
    await tester.pump();
    expect(
        find.descendant(
            of: k('hex-8.motorway'), matching: find.text('#123456')),
        findsOneWidget);
    await tester.tap(k('swatch-1.land'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsOneWidget);
  }, variant: desktop);

  testWidgets('map zoom: wheel and + / − step whole levels; pins follow',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final map = mapState(tester);
    expect(map.level, 16);
    final at = tester.getCenter(k('overview-map'));
    await scrollAt(tester, at, -100);
    expect(map.level, 17);
    expect(find.text('z17'), findsOneWidget);
    await scrollAt(tester, at, -50); // half a notch: not yet
    expect(map.level, 17);
    await scrollAt(tester, at, -50);
    expect(map.level, 18);
    await scrollAt(tester, at, 500);
    expect(map.level, 13);
    // only pins that start by z13 are drawn: my markers (z10) and
    // viewpoints (z10) yes, toilets (z14) and drinking water (z16) not yet
    expect(mapShows(tester, 'markers'), isTrue);
    expect(mapShows(tester, 'tourism'), isTrue);
    expect(mapShows(tester, 'water'), isFalse);
    for (var i = 0; i < 12; i++) {
      await tester.tap(k('zoom-out'));
    }
    await tester.pump();
    expect(map.level, OverviewMapState.minLevel);
    for (var i = 0; i < 12; i++) {
      await tester.tap(k('zoom-in'));
    }
    await tester.pump();
    expect(map.level, OverviewMapState.maxLevel);
    expect(home(tester).cylinder.current, 0);

    // dragging pans and keeps the level
    final before = map.viewBox;
    await tester.drag(k('overview-map'), const Offset(-120, 40));
    await tester.pumpAndSettle();
    expect(map.viewBox.left, greaterThan(before.left));
    expect(map.viewBox.width, closeTo(before.width, 1e-6));
  }, variant: desktop);

  testWidgets('hovering the zoom level shows its tooltip above the control',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final g = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await g.addPointer(location: tester.getCenter(k('zoom-level')));
    addTearDown(g.removePointer);
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    final tip = find.text('Adjust map zoom level');
    expect(tip, findsOneWidget);
    // clear of the + button
    expect(tester.getRect(tip).bottom,
        lessThan(tester.getRect(k('zoom-in')).top));
  }, variant: desktop);

  testWidgets('the drag bar resizes the sides (25 – 75 %), keeping the zoom',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final map = mapState(tester);
    await scrollAt(tester, tester.getCenter(k('overview-map')), 200);
    expect(map.level, 14);

    await tester.drag(k('split-bar'), const Offset(140, 0));
    await tester.pumpAndSettle();
    expect(tester.getSize(k('overview-map')).width, closeTo(700, 1));
    expect(map.level, 14);
    await tester.drag(k('split-bar'), const Offset(1000, 0));
    await tester.pumpAndSettle();
    expect(tester.getSize(k('overview-map')).width, closeTo(0.75 * 1400, 1));
    await tester.drag(k('split-bar'), const Offset(-2000, 0));
    await tester.pumpAndSettle();
    expect(tester.getSize(k('overview-map')).width, closeTo(0.25 * 1400, 1));
    expect(tester.getRect(k('ruler')).left,
        closeTo(0.25 * 1400 + DesktopEditor.barWidth, 1));
  }, variant: desktop);

  testWidgets('keys are ignored with Ctrl / Cmd / Alt and while typing',
      (tester) async {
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

    await tester.tap(k('advanced-button'));
    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();
    await tester.tap(k('color-search'));
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.keyA);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(c.current, 1);
  }, variant: desktop);

  testWidgets('resizing to a narrow window switches to the mobile layout and back',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    final h = home(tester);
    await tester.tap(k('ruler-tick-1'));
    await tester.pumpAndSettle();
    await setScreen(tester, const Size(700, 900));
    await tester.pumpAndSettle();
    expect(h.isMobile, isTrue);
    expect(h.cylinder.count, categories.length + 1);
    expect(h.cylinder.current, 0);
    expect(k('overview-face'), findsOneWidget);
    expect(k('ruler'), findsNothing);
    expect(k('advanced-button'), findsNothing);

    await setScreen(tester, desktopSize);
    await tester.pumpAndSettle();
    expect(h.isMobile, isFalse);
    expect(h.cylinder.count, 2);
    expect(h.cylinder.current, 0);
    expect(k('card-pins'), findsOneWidget);
  }, variant: desktop);

  testWidgets('pin data: every type has a known category and valid zooms', (tester) async {
    final ids = <String>{};
    for (final t in pinTypes) {
      expect(ids.add(t.id), isTrue, reason: 'duplicate ${t.id}');
      expect(pinCategories.any((c) => c.id == t.category), isTrue);
      expect(t.pinZoom, inInclusiveRange(pinZoomMin, pinZoomMax));
      expect(t.nameZoom == PinType.noName || t.nameZoom >= t.pinZoom, isTrue);
    }
    for (final c in pinCategories) {
      expect(PinController.typesOf(c.id), isNotEmpty);
    }
    // the map has pins of every category, spread well beyond the town
    for (final c in pinCategories) {
      expect(overviewPins.any((p) => p.category == c.id), isTrue,
          reason: c.id);
    }
    expect(overviewPins.where((p) => p.at.dx < -400 || p.at.dx > 800).length,
        greaterThan(100));
  });
}
