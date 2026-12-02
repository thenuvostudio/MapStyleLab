import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:osm_editor/app.dart';
import 'package:osm_editor/io/file_service.dart';
import 'package:osm_editor/state/pin_controller.dart';
import 'package:osm_editor/state/style_controller.dart';
import 'package:osm_editor/widgets/previews/map_draw.dart';

const desktopSize = Size(1400, 900);
const phoneSize = Size(390, 844);

class FakeFiles implements FileService {
  PickedFile? toPick;
  bool cancelSave = false;
  String? savedName;
  String? savedContent;
  int picks = 0;

  @override
  Future<PickedFile?> pickXml() async {
    picks++;
    return toPick;
  }

  @override
  Future<String?> saveXml(String suggestedName, String content) async {
    if (cancelSave) return null;
    savedName = suggestedName;
    savedContent = content;
    return '/tmp/$suggestedName';
  }
}

Future<void> setScreen(WidgetTester tester, Size size) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

Future<StyleController> pumpApp(
  WidgetTester tester, {
  required Size size,
  StyleController? style,
  PinController? pins,
  FakeFiles? files,
}) async {
  await setScreen(tester, size);
  final s = style ?? StyleController();
  await tester.pumpWidget(OsmEditorApp(
      style: s, pins: pins, fileService: files ?? FakeFiles()));
  await tester.pumpAndSettle();
  return s;
}

HomeScreenState home(WidgetTester tester) =>
    tester.state<HomeScreenState>(find.byType(HomeScreen));

Finder k(String key) => find.byKey(ValueKey(key));

MapPainter previewPainter(WidgetTester tester, int num) =>
    tester.widget<CustomPaint>(k('preview-$num')).painter! as MapPainter;

Color rgb(int v) => Color(0xFF000000 | v);

/// Text inside the real (non-mirror) panel of category [num].
Finder inPanel(int num, String text) =>
    find.descendant(of: k('panel-$num'), matching: find.text(text));
