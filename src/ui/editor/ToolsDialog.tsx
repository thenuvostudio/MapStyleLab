import { useEffect, useRef, useState } from 'react';

import type { FileService } from '../../io/fileService';
import { useStyleStore } from '../../state/styleStore';

/** Import / save the style file. */
export function ToolsDialog({ files, onClose }: { files: FileService; onClose: () => void }) {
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
      const n = useStyleStore.getState().importXml(picked.name, picked.text);
      setStatus(`Imported “${picked.name}” (${n} value${n === 1 ? '' : 's'}).`);
    } catch {
      setStatus(`“${picked.name}” is not a valid XML file. Nothing was changed.`);
    }
  }

  function saveFile() {
    const s = useStyleStore.getState();
    files.saveXml(s.fileName, s.exportXml());
    s.markSaved();
    setStatus(`Saved “${s.fileName}”.`);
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
