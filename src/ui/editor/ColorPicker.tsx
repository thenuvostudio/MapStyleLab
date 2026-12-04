import { useEffect, useRef } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';

/**
 * Colour picker dialog. Every change is applied live through [onChange];
 * Done, Escape or a click outside closes it and keeps the change. Cancel
 * closes it through [onCancel], which puts back the colour it opened with.
 */
export function ColorPicker({
  label,
  color,
  onChange,
  onClose,
  onCancel,
}: {
  label: string;
  color: string;
  onChange: (hex: string) => void;
  onClose: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="picker"
      aria-label={`${label} colour`}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // a click on the backdrop lands on the dialog element itself
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <h3>{label}</h3>
      <HexColorPicker color={color} onChange={onChange} />
      <label className="picker-hex">
        <span>Hex</span>
        <HexColorInput color={color} onChange={onChange} prefixed aria-label={`${label} hex value`} />
      </label>
      <div className="picker-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
