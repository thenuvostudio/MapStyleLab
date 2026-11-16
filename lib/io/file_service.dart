import 'dart:convert';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

class PickedFile {
  const PickedFile(this.name, this.text);
  final String name;
  final String text;
}

/// File open / save, behind an interface so it can be faked in tests.
abstract class FileService {
  /// Lets the user pick an `.xml` / `.osm` file. Null when cancelled.
  Future<PickedFile?> pickXml();

  /// Saves [content]. Returns where it went (a path or the file name), or
  /// null when the user cancelled.
  Future<String?> saveXml(String suggestedName, String content);
}

class PlatformFileService implements FileService {
  const PlatformFileService();

  static const _xmlGroup = XTypeGroup(
    label: 'XML style',
    extensions: ['xml', 'osm'],
    mimeTypes: ['application/xml', 'text/xml'],
    // .osm has no registered type on Apple platforms, so allow any data file
    uniformTypeIdentifiers: ['public.xml', 'public.data'],
  );

  @override
  Future<PickedFile?> pickXml() async {
    final file = await openFile(acceptedTypeGroups: const [_xmlGroup]);
    if (file == null) return null;
    final bytes = await file.readAsBytes();
    return PickedFile(file.name, utf8.decode(bytes, allowMalformed: true));
  }

  @override
  Future<String?> saveXml(String suggestedName, String content) async {
    final data = Uint8List.fromList(utf8.encode(content));
    final file =
        XFile.fromData(data, mimeType: 'application/xml', name: suggestedName);

    if (kIsWeb) {
      await file.saveTo(suggestedName); // browser download
      return suggestedName;
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.macOS:
      case TargetPlatform.windows:
      case TargetPlatform.linux:
        final location = await getSaveLocation(
          suggestedName: suggestedName,
          acceptedTypeGroups: const [_xmlGroup],
        );
        if (location == null) return null;
        await file.saveTo(location.path);
        return location.path;
      case TargetPlatform.android:
      case TargetPlatform.iOS:
      case TargetPlatform.fuchsia:
        // No save dialog on mobile: write into the app's documents folder.
        final dir = await getApplicationDocumentsDirectory();
        final path = '${dir.path}/$suggestedName';
        await file.saveTo(path);
        return path;
    }
  }
}
