import './editor.css';

import { useState } from 'react';

import { basicPinCategories, pinTypes } from '../../data/pins';
import { browserFileService, type FileService } from '../../io/fileService';
import { pinSelectors, useStyleStore } from '../../state/styleStore';
import { MenuIcon, SlidersIcon } from '../icons';
import { allColorCount, basicColorCount, CARD_TINTS } from './cardData';
import { ColorsCard } from './ColorsCard';
import { Cylinder } from './Cylinder';
import { PinsCard } from './PinsCard';
import { Ruler, type RulerStop } from './Ruler';
import { ToolsDialog } from './ToolsDialog';

/**
 * The edit side: the Pins and Colors cards on a turning cylinder, the ruler
 * along the bottom, and the Advanced settings toggle and Tools menu at the
 * top right.
 */
export function EditSide({ files = browserFileService }: { files?: FileService }) {
  const [index, setIndex] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [tools, setTools] = useState(false);
  const pins = useStyleStore((s) => s.pins);

  const categoriesOn = basicPinCategories.filter((c) => pinSelectors.categoryOn(pins, c.id)).length;
  const stops: RulerStop[] = [
    {
      label: 'Pins',
      count: advanced
        ? `${pinSelectors.shownCount(pins)} of ${pinTypes.length} types`
        : `${categoriesOn} of ${basicPinCategories.length} shown`,
      tint: CARD_TINTS[0],
    },
    { label: 'Colors', count: `${advanced ? allColorCount : basicColorCount} colours`, tint: CARD_TINTS[1] },
  ];

  return (
    <section className="edit-side" aria-label="Editor">
      <Cylinder
        index={index}
        onIndexChange={setIndex}
        faces={[
          <PinsCard key={`pins-${advanced}`} advanced={advanced} />,
          <ColorsCard key={`colors-${advanced}`} advanced={advanced} />,
        ]}
      />
      <div className="top-right">
        <button
          type="button"
          className={`icon-btn advanced-btn${advanced ? ' on' : ''}`}
          aria-label="Advanced settings"
          aria-pressed={advanced}
          data-tooltip={advanced ? 'Advanced settings: on' : 'Advanced settings'}
          onClick={() => setAdvanced((a) => !a)}
        >
          <SlidersIcon />
        </button>
        <button type="button" className="icon-btn" aria-label="Tools" title="Tools" onClick={() => setTools(true)}>
          <MenuIcon />
        </button>
      </div>
      <Ruler stops={stops} index={index} onGo={setIndex} />
      {tools && <ToolsDialog files={files} onClose={() => setTools(false)} />}
    </section>
  );
}
