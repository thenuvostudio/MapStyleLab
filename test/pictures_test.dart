import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/state/style_controller.dart';

import 'helpers.dart';

/// Finds a panel even while it is kept built but not shown.
Finder built(String key) => find.byKey(ValueKey(key), skipOffstage: false);

/// True when the panel is currently drawn from its cached picture.
bool isPicture(WidgetTester tester, String key) => tester
    .widget<SnapshotWidget>(find
        .ancestor(
          of: built(key),
          matching: find.byType(SnapshotWidget, skipOffstage: false),
        )
        .first)
    .controller
    .allowSnapshotting;

final desktop = TargetPlatformVariant.only(TargetPlatform.macOS);
final mobile = TargetPlatformVariant.only(TargetPlatform.android);

void main() {
  testWidgets('panels hidden at rest stay built, ready for the next turn',
      (tester) async {
    await pumpApp(tester, size: desktopSize);

    // panel 17 is one step left of the front: hidden, but already built
    expect(k('panel-17'), findsNothing);
    expect(built('panel-17'), findsOneWidget);
    // one step beyond the painted range on the right is built too
    expect(k('panel-5'), findsNothing);
    expect(built('panel-5'), findsOneWidget);
    // far-away panels are not
    expect(built('panel-9'), findsNothing);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    expect(k('panel-1'), findsNothing);
    expect(built('panel-1'), findsOneWidget);
    expect(built('panel-6'), findsOneWidget);
  }, variant: desktop);

  testWidgets('only the front panel at rest is live; a turn uses pictures',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    expect(isPicture(tester, 'panel-1'), isFalse);
    expect(isPicture(tester, 'panel-2'), isTrue);
    expect(isPicture(tester, 'panel-17'), isTrue);
    expect(isPicture(tester, 'mirror-panel-17'), isTrue);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(isPicture(tester, 'panel-1'), isTrue);
    expect(isPicture(tester, 'panel-2'), isTrue);

    await tester.pumpAndSettle();
    expect(isPicture(tester, 'panel-2'), isFalse);
    expect(isPicture(tester, 'panel-1'), isTrue);
    expect(tester.takeException(), isNull);
  }, variant: desktop);

  testWidgets('the front panel is editable again after a turn', (tester) async {
    final style = await pumpApp(tester, size: desktopSize);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();

    await tester.enterText(k('hex-1-land'), '#112233');
    await tester.pump();
    expect(style.colorOf(1, 'land'), rgb(0x112233));
    expect(previewPainter(tester, 1).resolve('land'), rgb(0x112233));
  }, variant: desktop);

  testWidgets('mobile: the front panel is live, the rest are pictures',
      (tester) async {
    await pumpApp(tester, size: phoneSize);
    expect(isPicture(tester, 'overview-face'), isFalse);
    expect(isPicture(tester, 'panel-1'), isTrue);
    await tester.drag(k('overview-map'), const Offset(-220, 0));
    await tester.pumpAndSettle();
    expect(isPicture(tester, 'overview-face'), isTrue);
    expect(isPicture(tester, 'panel-1'), isFalse);
    expect(tester.takeException(), isNull);
  }, variant: mobile);

  test('categorySignature changes only for the category that changed', () {
    final style = StyleController();
    final before = [for (var n = 1; n <= 17; n++) style.categorySignature(n)];

    style.setColor(3, StyleController.categoryOf(3).items.first.key,
        rgb(0x123456));
    final after = [for (var n = 1; n <= 17; n++) style.categorySignature(n)];
    for (var n = 1; n <= 17; n++) {
      expect(after[n - 1] == before[n - 1], n != 3, reason: 'category $n');
    }

    // switching the shown variant changes it too
    final roads = [
      for (var n = 1; n <= 17; n++)
        if (StyleController.categoryOf(n).hasVariants) n
    ].first;
    final standard = style.categorySignature(roads);
    style.setVariant(roads, 1);
    expect(style.categorySignature(roads), isNot(standard));

    // and resetting brings the original value back
    style.resetCategory(3);
    expect(style.categorySignature(3), before[2]);
  });
}
