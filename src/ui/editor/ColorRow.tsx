import { useState } from 'react';

import { colorId } from '../../io/styleXml';
import { notShown } from '../../map/notShown';
import { useStyleStore } from '../../state/styleStore';
import { ColorPicker } from './ColorPicker';

/**
 * label · round swatch · hex code. The swatch and the hex code both open
 * the colour picker. Colours the map can't show are dimmed, with the reason
 * on hover. Edits the colour in the variant currently shown for its
 * category (Standard / Low zoom).
 */
export function ColorRow({ num, colorKey, label }: { num: number; colorKey: string; label: string }) {
  const color = useStyleStore((s) => s.shownColor(num, colorKey));
  const [picking, setPicking] = useState(false);
  const id = colorId(num, colorKey);
  const reason = notShown[id];
  const open = () => setPicking(true);

  return (
    <div className={`color-row${reason ? ' not-shown' : ''}`} title={reason} data-testid={`color-${num}.${colorKey}`}>
      <span className="name">{label}</span>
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
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
