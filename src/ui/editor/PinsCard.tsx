import { useState } from 'react';

import { basicPinCategories, markersCategory, NO_NAME, pinCategories, pinTypes, pinTypesOf, zoomPlace, type PinType } from '../../data/pins';
import type { PinState } from '../../io/styleXml';
import { unavailablePins } from '../../map/pinLayers';
import { pinSelectors, useStyleStore } from '../../state/styleStore';
import { CARD_TINTS } from './cardData';
import { CardFrame, CollapsibleGroup, EyeButton, GroupLabel, PinIcon, Segment, Toggle, ZoomStepper } from './controls';

/** Colour of a pin category: its `<category>.<key>` style colour. */
function useCategoryColor(category: string): string {
  const colorId = pinCategories.find((c) => c.id === category)!.colorId;
  const dot = colorId.indexOf('.');
  return useStyleStore((s) => s.shownColor(Number(colorId.slice(0, dot)), colorId.slice(dot + 1)));
}

/** The Pins card; [advanced] shows every pin type. */
export function PinsCard({ advanced }: { advanced: boolean }) {
  return advanced ? <AdvancedPins /> : <BasicPins />;
}

// ------------------------------------------------------------ basic

function CategoryRow({ category, label }: { category: string; label: string }) {
  const pins = useStyleStore((s) => s.pins);
  const color = useCategoryColor(category);
  const on = pinSelectors.categoryOn(pins, category);
  const types = pinTypesOf(category);
  const missing = types.filter((t) => t.id in unavailablePins).length;
  const note =
    missing === 0
      ? undefined
      : missing === types.length
        ? "Not on this map (OpenMapTiles data doesn't include them)."
        : `${missing} of ${types.length} types not on this map (OpenMapTiles data doesn't include them).`;
  return (
    <div className={`row${on ? '' : ' off'}`} data-testid={`pin-cat-${category}`}>
      <PinIcon color={color} />
      <span className="name" title={note}>
        {label}
        {note && (
          <>
            <span className="unavailable-mark" aria-hidden="true"> *</span>
            <span className="sr-only"> ({note})</span>
          </>
        )}
      </span>
      <Toggle on={on} label={`Show ${label}`} onChange={(v) => useStyleStore.getState().setPinsOn(pinSelectors.idsOf(category), v)} />
    </div>
  );
}

function BasicPins() {
  return (
    <CardFrame tint={CARD_TINTS[0]} advanced={false} title="Pins">
      <GroupLabel>Points of interest</GroupLabel>
      {basicPinCategories
        .filter((c) => c.id !== markersCategory)
        .map((c) => (
          <CategoryRow key={c.id} category={c.id} label={c.label} />
        ))}
      <GroupLabel>My markers</GroupLabel>
      <CategoryRow category={markersCategory} label={pinCategories.find((c) => c.id === markersCategory)!.label} />
    </CardFrame>
  );
}

// ------------------------------------------------------------ advanced

const zoomKey = (s: PinState) => (s.on ? String(s.pinZoom) : 'off');
const DEFAULT_OPEN = ['food-and-drink'];

function PinTypeRow({ type }: { type: PinType }) {
  const state = useStyleStore((s) => s.pins[type.id]);
  const color = useCategoryColor(type.category);
  const { setPinsOn, stepPin, stepName } = useStyleStore.getState();
  const on = state.on;
  const show = (z: number) => (!on ? 'off' : z === NO_NAME ? '—' : String(z));
  // still editable (and saved), but the map can't show it
  const reason = unavailablePins[type.id];
  return (
    <div
      className={`prow${on ? '' : ' off'}${reason ? ' not-shown' : ''}`}
      title={reason}
      data-testid={`pin-row-${type.id}`}
    >
      <div className="pname">
        <Toggle on={on} label={`Show ${type.label}`} onChange={(v) => setPinsOn([type.id], v)} />
        <PinIcon color={color} />
        <span>{type.label}</span>
      </div>
      <div className="steps">
        <ZoomStepper
          label="Pin"
          name={`${type.label} pin zoom`}
          value={show(state.pinZoom)}
          enabled={on}
          narrow
          onStep={(d) => stepPin(type.id, d)}
        />
        <ZoomStepper
          label="Name"
          name={`${type.label} name zoom`}
          value={show(state.nameZoom)}
          enabled={on && state.nameZoom !== NO_NAME}
          narrow
          onStep={(d) => stepName(type.id, d)}
        />
      </div>
    </div>
  );
}

function AdvancedPins() {
  const pins = useStyleStore((s) => s.pins);
  const [byZoom, setByZoom] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(DEFAULT_OPEN));
  const { setPinsOn, shiftPins } = useStyleStore.getState();

  const toggle = (gid: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(gid)) next.add(gid);
      return next;
    });

  const group = (gid: string, title: string, list: PinType[], zoomGroup: boolean) => {
    const ids = list.map((t) => t.id);
    const shown = list.filter((t) => pins[t.id].on).length;
    const visible = shown > 0;
    return (
      <CollapsibleGroup
        key={gid}
        open={open.has(gid)}
        onToggle={() => toggle(gid)}
        title={title}
        count={zoomGroup ? `${list.length} type${list.length === 1 ? '' : 's'}` : `${shown}/${list.length} shown`}
        trailing={
          <EyeButton
            visible={visible}
            title={title}
            onClick={() => {
              // hiding a whole group also collapses it
              if (visible)
                setOpen((o) => {
                  const next = new Set(o);
                  next.delete(gid);
                  return next;
                });
              setPinsOn(ids, !visible);
            }}
          />
        }
      >
        {/* rows are only built for open groups: there are hundreds of types */}
        {open.has(gid) && (
          <>
            <div className="bulk">
              <button type="button" onClick={() => shiftPins(ids, -1)}>
                All earlier −1
              </button>
              <button type="button" onClick={() => shiftPins(ids, 1)}>
                All later +1
              </button>
            </div>
            {list.map((t) => (
              <PinTypeRow key={t.id} type={t} />
            ))}
          </>
        )}
      </CollapsibleGroup>
    );
  };

  let groups;
  if (!byZoom) {
    groups = pinCategories.map((c) => group(c.id, c.label, pinTypesOf(c.id), false));
  } else {
    const order = (k: string) => (k === 'off' ? 99 : Number(k));
    const keys = [...new Set(pinTypes.map((t) => zoomKey(pins[t.id])))].sort((a, b) => order(a) - order(b));
    groups = keys.map((k) =>
      group(
        `z:${k}`,
        k === 'off' ? 'Hidden' : `Pins from zoom ${k} · ${zoomPlace(Number(k))}`,
        pinTypes.filter((t) => zoomKey(pins[t.id]) === k),
        true,
      ),
    );
  }

  return (
    <CardFrame tint={CARD_TINTS[0]} advanced title="Pins">
      <div className="groupby">
        <span>Group by</span>
        <Segment
          label="Group pins by"
          options={['Category', 'Zoom level']}
          selected={byZoom ? 1 : 0}
          onSelect={(i) => {
            const zoom = i === 1;
            setByZoom(zoom);
            // hundreds of types: zoom groups start closed
            setOpen(new Set(zoom ? [] : DEFAULT_OPEN));
          }}
        />
      </div>
      <p className="zguide">
        Zoom guide: 10–12 city · 13–14 neighbourhood · 15 district · 16 a few blocks · 17 street · 18–21 building.
      </p>
      {groups}
    </CardFrame>
  );
}
