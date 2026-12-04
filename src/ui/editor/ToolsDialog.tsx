import { useEffect, useRef, useState } from 'react';

import type { FileService } from '../../io/fileService';
import { useStyleStore, type ImportSummary } from '../../state/styleStore';

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

function importMessage(name: string, r: ImportSummary): string {
  if (r.colors + r.pins === 0) return `No colours or pins found in “${name}”.`;
  const read = `Imported “${name}” (${plural(r.colors, 'colour')}, ${plural(r.pins, 'pin')}).`;
  return r.missing > 0 ? `${read} ${plural(r.missing, 'colour')} not in this file kept their current value.` : read;
}

/**
 * Import / save the style file. A finished import or save closes the dialog
 * and reports through [onDone] (shown as a toast); a file that can't be read
 * is reported here, so another can be picked.
 */
export function ToolsDialog({
  files,
  onClose,
  onDone,
}: {
  files: FileService;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileName = useStyleStore((s) => s.fileName);
  const dirty = useStyleStore((s) => s.dirty);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  async function importFile() {
    const picked = await files.pickXml();
    if (!picked) return;
    try {
      const r = useStyleStore.getState().importXml(picked.name, picked.text);
      onDone(importMessage(picked.name, r));
    } catch {
      setStatus(`“${picked.name}” is not a valid XML file. Nothing was changed.`);
    }
  }

  function saveFile() {
    const s = useStyleStore.getState();
    files.saveXml(s.fileName, s.exportXml());
    s.markSaved();
    onDone(`Saved “${s.fileName}”.`);
  }

  return (
    <dialog
      ref={dialog}
      className="tools"
      aria-label="Tools"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <h3>Tools</h3>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>
      <p className="file">
        {fileName}
        {dirty ? ' · unsaved changes' : ''}
      </p>
      <button type="button" className="tool" onClick={importFile}>
        <strong>Import XML</strong>
        <span>Load colours and pins from an .osm or .xml style file</span>
      </button>
      <button type="button" className="tool" onClick={saveFile}>
        <strong>Save XML</strong>
        <span>Save the current style with your edited colours and pins</span>
      </button>
      {status && (
        <p className="status" role="status">
          {status}
        </p>
      )}
    </dialog>
  );
}
