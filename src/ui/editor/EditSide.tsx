import './editor.css';

import { useEffect, useRef, useState } from 'react';

import { categories, colorCountOf } from '../../data/categories';
import { basicPinCategories, pinCategories, pinTypesOf } from '../../data/pins';
import { browserFileService, type FileService } from '../../io/fileService';
import type { PinState } from '../../io/styleXml';
import { usePickStore } from '../../state/pickStore';
import { pinSelectors, useStyleStore } from '../../state/styleStore';
import { MenuIcon, SlidersIcon } from '../icons';
import { basicColorCount, CARD_TINTS, pinRowKey } from './cardData';
import { ColorsCard } from './ColorsCard';
import { Cylinder } from './Cylinder';
import { DEFAULT_PIN_CATEGORY, PinsCard } from './PinsCard';
import { Ruler, type RulerStop } from './Ruler';
import type { RowFocus } from './scrollToGroup';
import { Toast, type ToastMessage } from './Toast';
import { ToolsDialog } from './ToolsDialog';

/** A ruler stop: a whole card, or (advanced) one category of a card. */
interface Stop extends RulerStop {
  readonly card: number;
  /** Advanced: the pin category id or colour category number to open. */
  readonly focus?: string | number;
}

/** Advanced: the stop each card starts on (Food and Drink; the first colours). */
const FIRST_STOPS: readonly number[] = [
  Math.max(
    pinCategories.findIndex((c) => c.id === DEFAULT_PIN_CATEGORY),
    0,
  ),
  pinCategories.length,
];

/** Advanced: the stop of a pin category, or of a colour category. */
const pinStop = (category: string) => pinCategories.findIndex((c) => c.id === category);
const colorStop = (num: number) => pinCategories.length + categories.findIndex((c) => c.num === num);

function advancedStops(pins: Readonly<Record<string, PinState>>): Stop[] {
  return [
    ...pinCategories.map((c) => {
      const types = pinTypesOf(c.id);
      const shown = types.filter((t) => pins[t.id].on).length;
      return { label: c.label, count: `Pins · ${shown}/${types.length} shown`, tint: CARD_TINTS[0], card: 0, focus: c.id };
    }),
    ...categories.map((c) => ({
      label: c.title,
      count: `Colors · ${colorCountOf(c)} colours`,
      tint: CARD_TINTS[1],
      card: 1,
      focus: c.num,
    })),
  ];
}

/**
 * The edit side: the Pins and Colors cards on a turning cylinder, the ruler
 * along the bottom, and the Advanced settings toggle and Tools menu at the
 * top right. With Advanced settings on, the ruler lists every category of
 * both cards: moving it turns to that category's card, opens the category
 * and closes the one before.
 *
 * A pick from the map (the pick store's focus request) turns Advanced
 * settings on, moves the ruler to the picked thing's category, and has
 * its card glide to the row and flash it.
 */
export function EditSide({ files = browserFileService }: { files?: FileService }) {
  const [stop, setStop] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [tools, setTools] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const pins = useStyleStore((s) => s.pins);
  /** Advanced: the stop each card was last on, to come back to it. */
  const lastStops = useRef([...FIRST_STOPS]);
  /** The row picked from the map, for the card it is on. */
  const [highlight, setHighlight] = useState<(RowFocus & { card: number }) | null>(null);
  const request = usePickStore((s) => s.focus);

  useEffect(() => {
    if (!request) return;
    const { target, at } = request;
    const [c, i, row] =
      target.kind === 'pin'
        ? [0, pinStop(target.category), pinRowKey(target.typeId)]
        : [1, colorStop(target.num), target.id];
    if (i < 0) return;
    lastStops.current[c] = i;
    // oxlint-disable-next-line react/set-state-in-effect -- following a pick made on the map
    setAdvanced(true);
    setStop(i);
    setHighlight({ card: c, row, at });
  }, [request]);

  const categoriesOn = basicPinCategories.filter((c) => pinSelectors.categoryOn(pins, c.id)).length;
  const stops: Stop[] = advanced
    ? advancedStops(pins)
    : [
        { label: 'Pins', count: `${categoriesOn} of ${basicPinCategories.length} shown`, tint: CARD_TINTS[0], card: 0 },
        { label: 'Colors', count: `${basicColorCount} colours`, tint: CARD_TINTS[1], card: 1 },
      ];
  const current = stops[Math.min(stop, stops.length - 1)];
  const card = current.card;

  const goStop = (i: number) => {
    // a pick's row stays highlighted only until the ruler moves on
    if (i !== stop) setHighlight(null);
    setStop(i);
    if (advanced) lastStops.current[stops[i].card] = i;
  };
  // the cards turned (dragged): advanced goes back to the category last used on that card
  const goCard = (c: number) => {
    if (c === card) return;
    setHighlight(null);
    setStop(advanced ? lastStops.current[c] : c);
  };
  const toggleAdvanced = () => {
    const next = !advanced;
    setHighlight(null);
    setAdvanced(next);
    setStop(next ? lastStops.current[card] : card);
  };

  return (
    <section className="edit-side" aria-label="Editor">
      <Cylinder
        index={card}
        onIndexChange={goCard}
        faces={[
          <PinsCard
            key={`pins-${advanced}`}
            advanced={advanced}
            focus={advanced && card === 0 ? (current.focus as string) : undefined}
            highlight={advanced && highlight?.card === 0 ? highlight : undefined}
          />,
          <ColorsCard
            key={`colors-${advanced}`}
            advanced={advanced}
            focus={advanced && card === 1 ? (current.focus as number) : undefined}
            highlight={advanced && highlight?.card === 1 ? highlight : undefined}
          />,
        ]}
      />
      <div className="top-right">
        <button
          type="button"
          className={`icon-btn advanced-btn${advanced ? ' on' : ''}`}
          aria-label="Advanced settings"
          aria-pressed={advanced}
          data-tooltip={advanced ? 'Advanced settings: on' : 'Advanced settings'}
          onClick={toggleAdvanced}
        >
          <SlidersIcon />
        </button>
        <button type="button" className="icon-btn" aria-label="Tools" title="Tools" onClick={() => setTools(true)}>
          <MenuIcon />
        </button>
      </div>
      <Ruler stops={stops} index={stop} onGo={goStop} label={advanced ? 'Categories' : 'Cards'} />
      {tools && (
        <ToolsDialog
          files={files}
          onClose={() => setTools(false)}
          onDone={(text) => {
            setTools(false);
            setToast({ id: Date.now(), text });
          }}
        />
      )}
      {toast && <Toast key={toast.id} toast={toast} onDone={() => setToast(null)} />}
    </section>
  );
}
