import { useEffect, useRef, useState, type ReactNode } from 'react';

import { basicPinCategories, markersCategory, NO_NAME, pinCategories, pinTypes, pinTypesOf, zoomPlace, type PinType } from '../../data/pins';
import type { PinState } from '../../io/styleXml';
import { unavailablePins } from '../../map/pinLayers';
import { subgroupsOf } from '../../data/pinSubgroups';
import { pinSelectors, useStyleStore } from '../../state/styleStore';
import { CARD_TINTS, pinRowKey } from './cardData';
import { CardFrame, CollapsibleGroup, EyeButton, GroupLabel, PinIcon, Segment, Toggle, ZoomStepper } from './controls';
import { useRulerFocus, type RowFocus } from './scrollToGroup';

/** Colour of a pin category: its `<category>.<key>` style colour. */
function useCategoryColor(category: string): string {
  const colorId = pinCategories.find((c) => c.id === category)!.colorId;
  const dot = colorId.indexOf('.');
  return useStyleStore((s) => s.shownColor(Number(colorId.slice(0, dot)), colorId.slice(dot + 1)));
}

/**
 * The Pins card; [advanced] shows every pin type. [focus] is the category
 * the ruler points at (advanced only): it opens, and the others close.
 * [highlight] is a pin type picked from the map (its {@link pinRowKey}, in
 * the [focus] category): the card glides on to its row and flashes it.
 */
export function PinsCard({ advanced, focus, highlight }: { advanced: boolean; focus?: string; highlight?: RowFocus }) {
  return advanced ? <AdvancedPins focus={focus} highlight={highlight} /> : <BasicPins />;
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
/** A closing group keeps its rows this long, so they slide shut (see .gbody). */
const CLOSE_MS = 400;

/** The category open when the advanced card first shows. */
export const DEFAULT_PIN_CATEGORY = 'food-and-drink';

/** "default 16": the zoom in OsmAnd's default style, to compare against. */
function defaultHint(type: PinType, zoom: number): string {
  if (!type.on) return 'default off';
  return `default ${zoom === NO_NAME ? '—' : zoom}`;
}

function ZoomColumn({ hint, changed, children }: { hint: string; changed: boolean; children: ReactNode }) {
  return (
    <div className="zcol">
      {children}
      <small className={`zdefault${changed ? ' changed' : ''}`}>{hint}</small>
    </div>
  );
}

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
      data-row={pinRowKey(type.id)}
      data-testid={`pin-row-${type.id}`}
    >
      <div className="pname">
        <Toggle on={on} label={`Show ${type.label}`} onChange={(v) => setPinsOn([type.id], v)} />
        <PinIcon color={color} />
        <span>{type.label}</span>
      </div>
      <div className="steps">
        <ZoomColumn hint={defaultHint(type, type.pinZoom)} changed={on !== type.on || (on && state.pinZoom !== type.pinZoom)}>
          <ZoomStepper
            label="Pin"
            name={`${type.label} pin zoom`}
            value={show(state.pinZoom)}
            enabled={on}
            narrow
            onStep={(d) => stepPin(type.id, d)}
          />
        </ZoomColumn>
        <ZoomColumn hint={defaultHint(type, type.nameZoom)} changed={on !== type.on || (on && state.nameZoom !== type.nameZoom)}>
          <ZoomStepper
            label="Name"
            name={`${type.label} name zoom`}
            value={show(state.nameZoom)}
            enabled={on && state.nameZoom !== NO_NAME}
            narrow
            onStep={(d) => stepName(type.id, d)}
          />
        </ZoomColumn>
      </div>
    </div>
  );
}

/** Rows built per frame: a big group (Shops has ~190 types) opens without a freeze. */
const ROWS_PER_FRAME = 16;

/**
 * The rows of an open group, under their sub-group headings, built a batch
 * per frame. The row [need] (a {@link pinRowKey}) and those before it are
 * built at once, so a pick from the map can glide straight to it.
 */
function GroupRows({ groups, need }: { groups: readonly (readonly [string, readonly PinType[]])[]; need?: string }) {
  const total = groups.reduce((n, [, types]) => n + types.length, 0);
  const [batches, setBatches] = useState(ROWS_PER_FRAME);
  const needAt = need === undefined ? -1 : groups.flatMap(([, types]) => types).findIndex((t) => pinRowKey(t.id) === need);
  const built = Math.max(batches, needAt + 1);
  useEffect(() => {
    if (built >= total || typeof requestAnimationFrame !== 'function') return;
    const frame = requestAnimationFrame(() => setBatches(built + ROWS_PER_FRAME));
    return () => cancelAnimationFrame(frame);
  }, [built, total]);
  const starts = groups.map((_, i) => groups.slice(0, i).reduce((n, [, types]) => n + types.length, 0));
  return groups.map(([sub, types], i) => {
    const shown = types.slice(0, Math.max(built - starts[i], 0));
    if (shown.length === 0) return null;
    return (
      <div key={sub} className="subgroup">
        {sub && <GroupLabel>{`${sub} · ${types.length}`}</GroupLabel>}
        {shown.map((t) => (
          <PinTypeRow key={t.id} type={t} />
        ))}
      </div>
    );
  });
}

function AdvancedPins({ focus, highlight }: { focus?: string; highlight?: RowFocus }) {
  const pins = useStyleStore((s) => s.pins);
  const card = useRef<HTMLElement>(null);
  const [byZoom, setByZoom] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set([focus ?? DEFAULT_PIN_CATEGORY]));
  // groups still sliding shut keep their rows until they have closed
  const [closing, setClosing] = useState<ReadonlySet<string>>(new Set());
  // the ruler moved to another category: show categories, glide to it, then
  // open it and close the rest
  const [focused, setFocused] = useState(focus);
  const [highlighted, setHighlighted] = useState(highlight?.at);
  if (focus !== focused || (highlight !== undefined && highlight.at !== highlighted)) {
    setFocused(focus);
    setHighlighted(highlight?.at);
    if (focus !== undefined) setByZoom(false);
  }
  useRulerFocus(
    focus,
    card,
    (f) => {
      setClosing(new Set([...open].filter((g) => g !== f)));
      setOpen(new Set([f]));
    },
    highlight,
  );
  useEffect(() => {
    if (closing.size === 0) return;
    const timer = window.setTimeout(() => setClosing(new Set()), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing]);
  const { setPinsOn, shiftPins } = useStyleStore.getState();

  const toggle = (gid: string) => {
    if (open.has(gid)) setClosing((c) => new Set([...c, gid]));
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(gid)) next.add(gid);
      return next;
    });
  };

  const group = (gid: string, title: string, list: PinType[], zoomGroup: boolean) => {
    const ids = list.map((t) => t.id);
    const shown = list.filter((t) => pins[t.id].on).length;
    const visible = shown > 0;
    return (
      <CollapsibleGroup
        key={gid}
        groupKey={gid}
        open={open.has(gid)}
        focused={gid === focus}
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
        {/* rows are only built for open (or closing) groups: there are hundreds of types */}
        {(open.has(gid) || closing.has(gid)) && (
          <>
            <div className="bulk">
              <button type="button" onClick={() => shiftPins(ids, -1)}>
                All earlier −1
              </button>
              <button type="button" onClick={() => shiftPins(ids, 1)}>
                All later +1
              </button>
            </div>
            <GroupRows groups={zoomGroup ? [['', list]] : subgroupsOf(gid, list)} need={gid === focus ? highlight?.row : undefined} />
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
    <CardFrame ref={card} tint={CARD_TINTS[0]} advanced title="Pins">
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
            setOpen(new Set(zoom ? [] : [focus ?? DEFAULT_PIN_CATEGORY]));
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
