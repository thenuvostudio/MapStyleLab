import { beforeEach, describe, expect, it } from 'vitest';

import { NO_NAME, pinTypes, pinTypesOf } from '../data/pins';
import type { PinState } from '../io/styleXml';
import { initialStyle, pinSelectors, useStyleStore } from '../state/styleStore';

const store = () => useStyleStore.getState();
/** Puts pins in a known state (the defaults come from OsmAnd's style and may change). */
const setPins = (pins: Record<string, PinState>) =>
  useStyleStore.setState({ pins: { ...store().pins, ...pins }, dirty: false });

beforeEach(() => useStyleStore.setState(initialStyle()));

describe('colours', () => {
  it('start with the defaults, namespaced per category', () => {
    expect(store().colorOf(1, 'residential')).toBe('#e0dfdf');
    expect(store().colorOf(8, 'residential')).toBe('#ffffff');
    expect(store().colorOf(8, 'residential', true)).toBe('#ddd6c8');
    expect(store().colorOf(6, 'track')).toBe('#74dcba');
    expect(store().colorOf(10, 'track')).toBe('#996600');
    expect(store().dirty).toBe(false);
    expect(() => store().colorOf(1, 'nope')).toThrow(RangeError);
    expect(() => store().setColor(1, 'nope', '#000000')).toThrow(RangeError);
    expect(() => store().setColor(1, 'land', 'red')).toThrow(RangeError);
  });

  it('setColor notifies once, marks dirty and keeps variants independent', () => {
    let calls = 0;
    const off = useStyleStore.subscribe(() => calls++);
    store().setColor(8, 'motorway', '#010203', true);
    expect(calls).toBe(1);
    expect(store().dirty).toBe(true);
    expect(store().colorOf(8, 'motorway', true)).toBe('#010203');
    expect(store().colorOf(8, 'motorway')).toBe('#e892a2');
    store().setColor(8, 'motorway', '#010203', true);
    expect(calls).toBe(1);
    store().setColor(1, 'land', 'AABBCC');
    expect(store().colorOf(1, 'land')).toBe('#aabbcc');
    off();
  });

  it('shown colour follows the selected variant', () => {
    expect(store().variantOf(8)).toBe(0);
    store().setVariant(8, 1);
    expect(store().shownColor(8, 'trunk')).toBe('#f6936f');
    store().setShownColor(8, 'trunk', '#222222');
    expect(store().colorOf(8, 'trunk', true)).toBe('#222222');
    expect(store().colorOf(8, 'trunk')).toBe('#f9b29c');
    store().setVariant(1, 1);
    expect(store().variantOf(1)).toBe(0);
    store().setVariant(8, 5);
    expect(store().variantOf(8)).toBe(1);
  });

  it('resetCategory resets both variants of that category only', () => {
    store().setColor(8, 'motorway', '#000001');
    store().setColor(8, 'motorway', '#000002', true);
    store().setColor(2, 'water', '#000003');
    store().resetCategory(8);
    expect(store().colorOf(8, 'motorway')).toBe('#e892a2');
    expect(store().colorOf(8, 'motorway', true)).toBe('#e66e89');
    expect(store().colorOf(2, 'water')).toBe('#000003');
  });
});

describe('pins', () => {
  it('stepPin moves the pin only, pushing the name up when needed', () => {
    setPins({
      'amenity=restaurant': { on: true, pinZoom: 14, nameZoom: 16 },
      'highway=crossing': { on: true, pinZoom: 16, nameZoom: NO_NAME },
    });
    store().stepPin('amenity=restaurant', 1);
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 15, nameZoom: 16 });
    store().stepPin('amenity=restaurant', 3); // → 18, name pushed to 18
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 18, nameZoom: 18 });
    store().stepPin('amenity=restaurant', -20);
    expect(store().pinOf('amenity=restaurant').pinZoom).toBe(10);
    expect(store().pinOf('amenity=restaurant').nameZoom).toBe(18);
    store().stepPin('highway=crossing', 2);
    expect(store().pinOf('highway=crossing').nameZoom).toBe(NO_NAME);
    expect(store().dirty).toBe(true);
  });

  it('stepName stays between the pin and the last level', () => {
    setPins({
      'amenity=cafe': { on: true, pinZoom: 15, nameZoom: 16 },
      'highway=crossing': { on: true, pinZoom: 16, nameZoom: NO_NAME },
    });
    store().stepName('amenity=cafe', -5);
    expect(store().pinOf('amenity=cafe').nameZoom).toBe(15);
    store().stepName('amenity=cafe', 50);
    expect(store().pinOf('amenity=cafe').nameZoom).toBe(21);
    store().stepName('highway=crossing', -1);
    expect(store().pinOf('highway=crossing').nameZoom).toBe(NO_NAME);
  });

  it('no-op changes do not mark dirty', () => {
    setPins({ 'amenity=cafe': { on: true, pinZoom: 15, nameZoom: 16 } });
    store().setPinsOn(['amenity=cafe'], true);
    store().stepPin('marker', -1);
    expect(store().dirty).toBe(false);
  });

  it('category helpers', () => {
    const ids = pinSelectors.idsOf('food-and-drink');
    expect(ids).toEqual(pinTypesOf('food-and-drink').map((t) => t.id));
    setPins(Object.fromEntries(ids.map((id, i) => [id, { on: true, pinZoom: 13 + (i % 3), nameZoom: 18 }])));
    expect(pinSelectors.categoryZoom(store().pins, 'food-and-drink')).toBe(13);
    store().shiftPins(ids, 2);
    expect(pinSelectors.categoryZoom(store().pins, 'food-and-drink')).toBe(15);
    expect(pinSelectors.visibleAt(store().pins, 'food-and-drink', 14)).toBe(false);
    expect(pinSelectors.visibleAt(store().pins, 'food-and-drink', 15)).toBe(true);
    const shownBefore = pinSelectors.shownCount(store().pins);
    store().setPinsOn(ids, false);
    expect(pinSelectors.categoryOn(store().pins, 'food-and-drink')).toBe(false);
    expect(pinSelectors.categoryShownCount(store().pins, 'food-and-drink')).toBe(0);
    expect(pinSelectors.shownCount(store().pins)).toBe(shownBefore - ids.length);
    expect(pinSelectors.shownCount(initialStyle().pins)).toBe(pinTypes.filter((t) => t.on).length);
  });
});
