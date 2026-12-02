import 'package:flex_color_picker/flex_color_picker.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'helpers.dart';

// The 17 category panels now only appear in the mobile layout (the desktop
// has the Pins and Colors cards). A wide tablet keeps their hex fields.
final tablet = TargetPlatformVariant.only(TargetPlatform.android);
const tabletSize = Size(1200, 800);

/// Brings category [num]'s panel to the front (panel 0 is the overview).
Future<void> showPanel(WidgetTester tester, int num) async {
  home(tester).cylinder.jumpTo(num);
  await tester.pumpAndSettle();
}

Future<TestGesture> mouseAt(WidgetTester tester, Offset at) async {
  final g = await tester.createGesture(kind: PointerDeviceKind.mouse);
  await g.addPointer(location: at);
  addTearDown(g.removePointer);
  await tester.pump();
  return g;
}

void main() {
  testWidgets('a drag never starts on a colour row; vertical drags scroll',
      (tester) async {
    await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
    final c = home(tester).cylinder;
    await tester.drag(inPanel(1, 'Land background'), const Offset(-400, 0));
    await tester.pumpAndSettle();
    expect(c.current, 1);
    await tester.drag(k('hex-1-residential'), const Offset(-400, 0));
    await tester.pumpAndSettle();
    expect(c.current, 1);

    c.jumpTo(3); // Nature: 14 colours, needs scrolling
    await tester.pumpAndSettle();
    final before = tester.getTopLeft(inPanel(3, 'Forest / wood')).dy;
    await tester.drag(inPanel(3, 'Forest / wood'), const Offset(0, -70));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(inPanel(3, 'Forest / wood')).dy, lessThan(before - 30));
    expect(c.current, 3);
  }, variant: tablet);

  testWidgets('hex field: valid input applies live, invalid is ignored, blur restores',
      (tester) async {
    final style = await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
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
  }, variant: tablet);

  testWidgets('edits repaint the panel preview and the overview map', (tester) async {
    await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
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
    expect(ov.revision, isNot(before)); // repainted (colours + pins)
    expect(ov.resolve('1.land'), rgb(0x010203));
  }, variant: tablet);

  testWidgets('Reset to defaults restores the category', (tester) async {
    final style = await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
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
  }, variant: tablet);

  testWidgets('the swatch opens a colour picker', (tester) async {
    await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
    await tester.tap(k('swatch-1-land'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsOneWidget);
    // keys do not turn the cylinder while the picker is open
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 1);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.byType(ColorPicker), findsNothing);
  }, variant: tablet);

  testWidgets('hovering or focusing a row highlights its map feature', (tester) async {
    await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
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
  }, variant: tablet);

  testWidgets('Roads: Standard / Low zoom keep separate values', (tester) async {
    final style = await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
    home(tester).cylinder.jumpTo(8);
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
  }, variant: tablet);

  testWidgets('keys are ignored with Ctrl / Cmd / Alt and while typing', (tester) async {
    await pumpApp(tester, size: tabletSize);
    await showPanel(tester, 1);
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
    expect(c.current, 1);

    await tester.tap(k('hex-1-land'));
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(c.current, 1);
  }, variant: tablet);
}
