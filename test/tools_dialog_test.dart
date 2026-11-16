import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/io/file_service.dart';

import 'helpers.dart';

final desktop = TargetPlatformVariant.only(TargetPlatform.macOS);

String status(WidgetTester tester) => tester.widget<Text>(k('tools-status')).data!;

Future<void> open(WidgetTester tester) async {
  await tester.tap(k('tools-button'));
  await tester.pumpAndSettle();
  expect(find.text('Tools'), findsOneWidget);
}

void main() {
  testWidgets('opens from the hamburger; closes with ×, Esc and outside click',
      (tester) async {
    await pumpApp(tester, size: desktopSize);
    expect(find.text('Tools'), findsNothing);

    await open(tester);
    expect(find.text('Import XML'), findsOneWidget);
    expect(find.text('Save XML'), findsOneWidget);
    // centred card, at most 420 px wide
    final card = tester.getRect(k('tools-import'));
    expect(card.width, lessThanOrEqualTo(420));
    expect(card.center.dx, closeTo(700, 1));
    await tester.tap(k('tools-close'));
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsNothing);

    await open(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsNothing);

    await open(tester);
    await tester.tapAt(const Offset(20, 880));
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsNothing);
  }, variant: desktop);

  testWidgets('cylinder keys are ignored while the dialog is open', (tester) async {
    await pumpApp(tester, size: desktopSize);
    await open(tester);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 0);
    await tester.tap(k('tools-close'));
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.keyD);
    await tester.pumpAndSettle();
    expect(home(tester).cylinder.current, 1);
  }, variant: desktop);

  testWidgets('Import XML loads colours from the file', (tester) async {
    final files = FakeFiles()
      ..toPick = const PickedFile('town.render.xml', '''
<renderingStyle name="town">
  <renderingConstant name="osmEditor.c1.land" value="#102030"/>
  <renderingConstant name="osmEditor.c2.water" value="#405060"/>
</renderingStyle>''');
    final style = await pumpApp(tester, size: desktopSize, files: files);
    await open(tester);
    await tester.tap(k('tools-import'));
    await tester.pumpAndSettle();
    expect(status(tester), 'Imported “town.render.xml” (2 colours).');
    expect(style.colorOf(1, 'land'), rgb(0x102030));
    expect(style.colorOf(2, 'water'), rgb(0x405060));
    await tester.tap(k('tools-close'));
    await tester.pumpAndSettle();
    // the panel behind shows the imported value
    expect(find.descendant(of: k('hex-1-land'), matching: find.text('#102030')),
        findsOneWidget);
    expect(previewPainter(tester, 1).resolve('land'), rgb(0x102030));
  }, variant: desktop);

  testWidgets('Import XML reports invalid files and cancelling does nothing',
      (tester) async {
    final files = FakeFiles()..toPick = const PickedFile('broken.xml', '<a><b></a>');
    final style = await pumpApp(tester, size: desktopSize, files: files);
    final before = style.exportXml();
    await open(tester);
    await tester.tap(k('tools-import'));
    await tester.pumpAndSettle();
    expect(status(tester), '“broken.xml” is not valid XML.');
    expect(style.exportXml(), before);

    files.toPick = null; // user cancels the file picker
    await tester.tap(k('tools-import'));
    await tester.pumpAndSettle();
    expect(files.picks, 2);
    expect(status(tester), '“broken.xml” is not valid XML.');
  }, variant: desktop);

  testWidgets('Save XML writes the edited colours', (tester) async {
    final files = FakeFiles();
    final style = await pumpApp(tester, size: desktopSize, files: files);
    await tester.enterText(k('hex-1-land'), '#a1b2c3');
    await tester.pump();
    expect(style.dirty, isTrue);
    FocusManager.instance.primaryFocus!.unfocus();
    await open(tester);

    files.cancelSave = true;
    await tester.tap(k('tools-save'));
    await tester.pumpAndSettle();
    expect(status(tester), '');
    expect(style.dirty, isTrue);

    files.cancelSave = false;
    await tester.tap(k('tools-save'));
    await tester.pumpAndSettle();
    expect(files.savedName, 'osm-editor.render.xml');
    expect(files.savedContent, contains('name="osmEditor.c1.land" value="#a1b2c3"'));
    expect(status(tester), 'Saved “osm-editor.render.xml”.');
    expect(style.dirty, isFalse);
  }, variant: desktop);

  testWidgets('hovering the title reveals the brush, which opens Tools', (tester) async {
    await pumpApp(tester, size: desktopSize);
    // hidden brush ignores clicks
    await tester.tap(k('brush-button'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsNothing);

    final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await mouse.addPointer(location: tester.getCenter(k('app-title')));
    addTearDown(mouse.removePointer);
    await tester.pumpAndSettle();
    await tester.tap(k('brush-button'));
    await tester.pumpAndSettle();
    expect(find.text('Tools'), findsOneWidget);
  }, variant: desktop);
}
