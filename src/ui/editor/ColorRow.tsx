import { useState } from 'react';

import { colorId } from '../../io/styleXml';
import { notShown } from '../../map/notShown';
import { useStyleStore } from '../../state/styleStore';
import { ColorPicker } from './ColorPicker';

/**
 * label · round swatch · hex code. The swatch and the hex code both open
 * the colour picker. Colours the map can't show are dimmed, with the reason
 * on hover. Edits the colour in the variant currently shown for its
 * category (Standard / Low zoom), by day or by night. At night, a colour
 * the imported style shares with other colours says so: OsmAnd changes
 * them together.
 */
const SHARED_NOTE = 'In this style, other colours use the same night colour. Changing it changes them too in OsmAnd.';

export function ColorRow({ num, colorKey, label }: { num: number; colorKey: string; label: string }) {
  const color = useStyleStore((s) => s.shownColor(num, colorKey));
  // the colour and saved state when the picker opened, for Cancel
  const [picking, setPicking] = useState<{ color: string; dirty: boolean } | null>(null);
  const id = colorId(num, colorKey);
  const shared = useStyleStore((s) => s.nightMode && s.nightShared[id] === true);
  const reason = notShown[id] ?? (shared ? SHARED_NOTE : undefined);
  const open = () => setPicking({ color, dirty: useStyleStore.getState().dirty });
  const cancel = () => {
    if (!picking) return;
    useStyleStore.getState().setShownColor(num, colorKey, picking.color);
    if (!picking.dirty) useStyleStore.setState({ dirty: false });
    setPicking(null);
  };

  return (
    <div className={`color-row${notShown[id] ? ' not-shown' : ''}`} title={reason} data-row={id} data-testid={`color-${num}.${colorKey}`}>
      <span className="name">
        {label}
        {shared && (
          <span className="shared" data-testid={`shared-${num}.${colorKey}`}>
            {' '}
            · shared
          </span>
        )}
      </span>
      <button
        type="button"
        className="swatch"
        style={{ background: color }}
        aria-label={`${label} colour`}
        data-testid={`swatch-${num}.${colorKey}`}
        onClick={open}
      />
      <button
        type="button"
        className="hex"
        aria-label={`${label} hex value, pick a colour`}
        data-testid={`hex-${num}.${colorKey}`}
        onClick={open}
      >
        {color}
      </button>
      {picking && (
        <ColorPicker
          label={label}
          color={color}
          onChange={(hex) => useStyleStore.getState().setShownColor(num, colorKey, hex)}
          onClose={() => setPicking(null)}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
