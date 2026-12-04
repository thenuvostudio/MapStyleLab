/**
 * Single source of truth for the style: every colour and every pin setting
 * (ported from lib/state/style_controller.dart and pin_controller.dart).
 *
 * Colours are namespaced by category (`c8.residential` ≠ `c1.residential`).
 * Categories with a Low zoom variant keep a second, independent set of values,
 * and every colour has a night value too (OsmAnd's night mode). Both colours
 * and pins are saved in the style XML.
 */
import { create } from 'zustand';

import { categories, hasVariants, itemsOf, parseHex, type StyleCategory } from '../data/categories';
import { nightLowZoomDefaults, nightStandardDefaults } from '../data/nightDefaults.generated';
import { nightOverrides } from '../data/nightOverrides';
import { NO_NAME, PIN_ZOOM_MAX, PIN_ZOOM_MIN, pinTypes, pinTypesOf } from '../data/pins';
import {
  colorId,
  DEFAULT_FILE_NAME,
  parseStyle,
  writeStyle,
  type PinState,
} from '../io/styleXml';

type Colors = Readonly<Record<string, string>>;

/** What an import read. */
export interface ImportSummary {
  /** Colour values read (standard + low zoom). */
  readonly colors: number;
  readonly pins: number;
  /** Colour values the file has no value for; they keep their current value. */
  readonly missing: number;
}
type Pins = Readonly<Record<string, PinState>>;

export interface StyleState {
  readonly standard: Colors;
  readonly lowZoom: Colors;
  /** Night values of [standard] and [lowZoom]. */
  readonly night: Colors;
  readonly lowZoomNight: Colors;
  /** True while the Colors card edits, and the map shows, the night colours. */
  readonly nightMode: boolean;
  /** Colour ids whose night value the imported style shares with other colours. */
  readonly nightShared: Readonly<Record<string, true>>;
  /** Category num → 0 = standard, 1 = low zoom. */
  readonly variant: Readonly<Record<number, number>>;
  readonly pins: Pins;
  /** The imported file, written back into on export. */
  readonly baseXml: string | null;
  /** Name used when saving (the imported file's name, if any). */
  readonly fileName: string;
  /** True when there are edits that have not been saved. */
  readonly dirty: boolean;

  colorOf(num: number, key: string, lowZoom?: boolean, night?: boolean): string;
  /** The colour the map preview uses: day or night, as [nightMode] says. */
  previewColorOf(num: number, key: string, lowZoom?: boolean): string;
  /** Colour of [key] in the variant (and day / night) currently shown for category [num]. */
  shownColor(num: number, key: string): string;
  setColor(num: number, key: string, hex: string, lowZoom?: boolean, night?: boolean): void;
  setShownColor(num: number, key: string, hex: string): void;
  setNightMode(on: boolean): void;
  variantOf(num: number): number;
  setVariant(num: number, variant: number): void;
  /** Resets every colour of the category, in both variants, day and night. */
  resetCategory(num: number): void;

  pinOf(id: string): PinState;
  setPinsOn(ids: readonly string[], on: boolean): void;
  /** Moves when the pin appears; its name follows only if it would be earlier than the pin. */
  stepPin(id: string, delta: number): void;
  stepName(id: string, delta: number): void;
  /** Every listed pin (and its name) appears [delta] levels earlier / later. */
  shiftPins(ids: readonly string[], delta: number): void;

  /**
   * Loads colours and pins from an XML style file (a MapStyleLab file or a
   * real OsmAnd style). Returns what was read. Throws a SyntaxError when [text] is not valid XML; the style
   * is then left untouched.
   */
  importXml(name: string, text: string): ImportSummary;
  /** The current style as XML (edits written back into the imported file). */
  exportXml(): string;
  markSaved(): void;
}

const categoryOf = (num: number): StyleCategory => {
  const cat = categories.find((c) => c.num === num);
  if (!cat) throw new RangeError(`Unknown category ${num}`);
  return cat;
};

interface ColorSets {
  standard: Record<string, string>;
  lowZoom: Record<string, string>;
  night: Record<string, string>;
  lowZoomNight: Record<string, string>;
}

/**
 * A category's default colours. Night defaults are OsmAnd's own night
 * colours (from default.render.xml) where it has them, else the day colour,
 * as OsmAnd does.
 */
function categoryDefaults(cat: StyleCategory): ColorSets {
  const d: ColorSets = { standard: {}, lowZoom: {}, night: {}, lowZoomNight: {} };
  for (const item of itemsOf(cat)) {
    const id = colorId(cat.num, item.key);
    d.standard[id] = item.defaultHex.toLowerCase();
    d.night[id] = nightOverrides[id] ?? nightStandardDefaults[id] ?? d.standard[id];
    if (hasVariants(cat)) {
      d.lowZoom[id] = (item.lowZoomHex ?? item.defaultHex).toLowerCase();
      d.lowZoomNight[id] = nightLowZoomDefaults[id] ?? nightStandardDefaults[id] ?? d.lowZoom[id];
    }
  }
  return d;
}

function defaultColors(): ColorSets {
  const all: ColorSets = { standard: {}, lowZoom: {}, night: {}, lowZoomNight: {} };
  for (const cat of categories) {
    const d = categoryDefaults(cat);
    for (const k of ['standard', 'lowZoom', 'night', 'lowZoomNight'] as const) Object.assign(all[k], d[k]);
  }
  return all;
}

/** The colour set holding the [lowZoom] / [night] values. */
const setKey = (lowZoom: boolean, night: boolean): keyof ColorSets =>
  night ? (lowZoom ? 'lowZoomNight' : 'night') : lowZoom ? 'lowZoom' : 'standard';

/** The two colour sets the map preview draws with now. */
export function previewColors(s: Pick<StyleState, 'standard' | 'lowZoom' | 'night' | 'lowZoomNight' | 'nightMode'>): {
  standard: Colors;
  lowZoom: Colors;
} {
  return s.nightMode ? { standard: s.night, lowZoom: s.lowZoomNight } : { standard: s.standard, lowZoom: s.lowZoom };
}

export const defaultPins = (): Record<string, PinState> =>
  Object.fromEntries(pinTypes.map((t) => [t.id, { on: t.on, pinZoom: t.pinZoom, nameZoom: t.nameZoom }]));

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

function shifted(s: PinState, delta: number): PinState {
  const pinZoom = clamp(s.pinZoom + delta, PIN_ZOOM_MIN, PIN_ZOOM_MAX);
  const nameZoom = s.nameZoom === NO_NAME ? NO_NAME : clamp(s.nameZoom + delta, pinZoom, PIN_ZOOM_MAX);
  return { ...s, pinZoom, nameZoom };
}

const samePin = (a: PinState, b: PinState): boolean =>
  a.on === b.on && a.pinZoom === b.pinZoom && a.nameZoom === b.nameZoom;

export function initialStyle() {
  return {
    ...defaultColors(),
    nightMode: false,
    nightShared: {},
    variant: {},
    pins: defaultPins(),
    baseXml: null,
    fileName: DEFAULT_FILE_NAME,
    dirty: false,
  };
}

export const useStyleStore = create<StyleState>()((set, get) => {
  /** Applies a pin update; marks dirty only when something changed. */
  const updatePins = (ids: readonly string[], f: (s: PinState) => PinState) => {
    const pins = get().pins;
    let next: Record<string, PinState> | null = null;
    for (const id of ids) {
      const before = pins[id];
      if (!before) throw new RangeError(`Unknown pin ${id}`);
      const after = f(before);
      if (!samePin(before, after)) (next ??= { ...pins })[id] = after;
    }
    if (next) set({ pins: next, dirty: true });
  };

  return {
    ...initialStyle(),

    colorOf(num, key, lowZoom = false, night = false) {
      const id = colorId(num, key);
      const state = get();
      // a colour without a Low zoom variant uses its standard value at every zoom
      const color = (lowZoom ? state[setKey(true, night)][id] : undefined) ?? state[setKey(false, night)][id];
      if (color === undefined) throw new RangeError(`Unknown colour ${id}`);
      return color;
    },

    previewColorOf: (num, key, lowZoom = false) => get().colorOf(num, key, lowZoom, get().nightMode),

    shownColor: (num, key) => get().colorOf(num, key, get().variantOf(num) === 1, get().nightMode),

    setColor(num, key, hex, lowZoom = false, night = false) {
      const id = colorId(num, key);
      const state = get();
      if (!(id in state.standard)) throw new RangeError(`Unknown colour ${id}`);
      const value = parseHex(hex);
      if (value == null) throw new RangeError(`Not a #rrggbb colour: ${hex}`);
      const k = setKey(lowZoom && id in state.lowZoom, night);
      if (state[k][id] !== value) set({ [k]: { ...state[k], [id]: value }, dirty: true });
    },

    setShownColor: (num, key, hex) => get().setColor(num, key, hex, get().variantOf(num) === 1, get().nightMode),

    setNightMode(on) {
      if (get().nightMode !== on) set({ nightMode: on });
    },

    variantOf: (num) => get().variant[num] ?? 0,

    setVariant(num, variant) {
      if (!hasVariants(categoryOf(num)) || (variant !== 0 && variant !== 1)) return;
      if (get().variantOf(num) === variant) return;
      set({ variant: { ...get().variant, [num]: variant } });
    },

    resetCategory(num) {
      const d = categoryDefaults(categoryOf(num));
      const now = get();
      set({
        standard: { ...now.standard, ...d.standard },
        lowZoom: { ...now.lowZoom, ...d.lowZoom },
        night: { ...now.night, ...d.night },
        lowZoomNight: { ...now.lowZoomNight, ...d.lowZoomNight },
        dirty: true,
      });
    },

    pinOf(id) {
      const s = get().pins[id];
      if (!s) throw new RangeError(`Unknown pin ${id}`);
      return s;
    },

    setPinsOn: (ids, on) => updatePins(ids, (s) => ({ ...s, on })),

    stepPin: (id, delta) =>
      updatePins([id], (s) => {
        const pinZoom = clamp(s.pinZoom + delta, PIN_ZOOM_MIN, PIN_ZOOM_MAX);
        const nameZoom = s.nameZoom !== NO_NAME && s.nameZoom < pinZoom ? pinZoom : s.nameZoom;
        return { ...s, pinZoom, nameZoom };
      }),

    stepName: (id, delta) =>
      updatePins([id], (s) =>
        s.nameZoom === NO_NAME ? s : { ...s, nameZoom: clamp(s.nameZoom + delta, s.pinZoom, PIN_ZOOM_MAX) },
      ),

    shiftPins: (ids, delta) => updatePins(ids, (s) => shifted(s, delta)),

    importXml(name, text) {
      const parsed = parseStyle(text);
      // files without pins (e.g. from the Flutter version) get the default pins
      const now = get();
      set({
        standard: { ...now.standard, ...parsed.standard },
        lowZoom: { ...now.lowZoom, ...parsed.lowZoom },
        night: { ...now.night, ...parsed.night },
        lowZoomNight: { ...now.lowZoomNight, ...parsed.lowZoomNight },
        nightShared: Object.fromEntries(parsed.nightShared.map((id) => [id, true] as const)),
        pins: { ...defaultPins(), ...parsed.pins },
        baseXml: text,
        fileName: name,
        dirty: false,
      });
      return {
        colors: Object.keys(parsed.standard).length + Object.keys(parsed.lowZoom).length,
        pins: Object.keys(parsed.pins).length,
        missing: parsed.missing,
      };
    },

    exportXml: () => writeStyle(get(), get().baseXml),

    markSaved() {
      if (get().dirty) set({ dirty: false });
    },
  };
});

/** Pin helpers derived from the store's pin map. */
export const pinSelectors = {
  shownCount: (pins: Pins): number => Object.values(pins).filter((s) => s.on).length,

  /** True when any pin type of [category] is shown. */
  categoryOn: (pins: Pins, category: string): boolean => pinTypesOf(category).some((t) => pins[t.id].on),

  categoryShownCount: (pins: Pins, category: string): number =>
    pinTypesOf(category).filter((t) => pins[t.id].on).length,

  /** The earliest zoom a pin of [category] appears from (among shown types, or all when none is shown). */
  categoryZoom(pins: Pins, category: string): number {
    const types = pinTypesOf(category);
    const shown = types.filter((t) => pins[t.id].on);
    return Math.min(...(shown.length > 0 ? shown : types).map((t) => pins[t.id].pinZoom));
  },

  /** True when some pin of [category] is drawn at zoom [level]. */
  visibleAt: (pins: Pins, category: string, level: number): boolean =>
    pinTypesOf(category).some((t) => pins[t.id].on && pins[t.id].pinZoom <= level),

  idsOf: (category: string): string[] => pinTypesOf(category).map((t) => t.id),
};
