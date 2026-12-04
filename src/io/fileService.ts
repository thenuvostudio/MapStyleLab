/**
 * File open / save in the browser (ported from lib/io/file_service.dart),
 * behind an interface so it can be faked in tests.
 */

export interface PickedFile {
  readonly name: string;
  readonly text: string;
}

export interface FileService {
  /** Lets the user pick an `.xml` / `.osm` file. Null when cancelled. */
  pickXml(): Promise<PickedFile | null>;
  /** Saves [content] as a download named [suggestedName]. */
  saveXml(suggestedName: string, content: string): void;
}

export const browserFileService: FileService = {
  pickXml() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.xml,.osm,application/xml,text/xml';
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        resolve(file ? { name: file.name, text: await file.text() } : null);
      });
      input.addEventListener('cancel', () => resolve(null));
      input.click();
    });
  },

  saveXml(suggestedName, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  },
};
