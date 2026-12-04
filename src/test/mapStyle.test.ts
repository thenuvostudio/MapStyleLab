import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { beforeEach, describe, expect, it } from 'vitest';

import { categories, itemsOf } from '../data/categories';
import { applyColors, buildStyle, changedColorIds, shownColorIds, targetsByColor } from '../map/buildStyle';
import { bindingValue, LOW_ZOOM_BELOW } from '../map/colorBindings';
import { notShown } from '../map/notShown';
import { colorId } from '../io/styleXml';
import { initialStyle, useStyleStore } from '../state/styleStore';

const store = () => useStyleStore.getState();
const allIds = categories.flatMap((c) => itemsOf(c).map((i) => colorId(c.num, i.key)));

beforeEach(() => useStyleStore.setState(initialStyle()));

describe('colour coverage', () => {
  it('every colour is drawn on the map or listed as not shown, never both', () => {
    const missing = allIds.filter((id) => !shownColorIds.has(id) && !(id in notShown));
    const both = allIds.filter((id) => shownColorIds.has(id) && id in notShown);
    expect(missing).toEqual([]);
    expect(both).toEqual([]);
  });

  it('only real colour ids are used', () => {
    const known = new Set(allIds);
    expect([...shownColorIds].filter((id) => !known.has(id))).toEqual([]);
    expect(Object.keys(notShown).filter((id) => !known.has(id))).toEqual([]);
  });

  it('most colours are shown', () => {
    expect(allIds).toHaveLength(159);
    expect(shownColorIds.size).toBeGreaterThanOrEqual(100);
  });
});

describe('generated style', () => {
  it('is a valid MapLibre style', () => {
    const errors = validateStyleMin(buildStyle(store().colorOf, store().pinOf) as never);
    expect(errors.map((e) => e.message)).toEqual([]);
  });

  it('has unique layer ids and starts with the land colour', () => {
    const style = buildStyle(store().colorOf, store().pinOf);
    const ids = style.layers.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(style.layers[0]).toMatchObject({ type: 'background', paint: { 'background-color': '#f2efe9' } });
  });

  it('road fills switch to their low zoom colour below zoom 13', () => {
    expect(bindingValue('c8.motorway', store().colorOf)).toEqual(['step', ['zoom'], '#e66e89', LOW_ZOOM_BELOW, '#e892a2']);
    expect(bindingValue('c9.c-motorway', store().colorOf)).toBe('#dc2a67');
  });

  it('POI labels pick their colour by class', () => {
    const style = buildStyle(store().colorOf, store().pinOf);
    const poi = style.layers.find((l) => l.id === 'label-poi-r1') as unknown as { paint: Record<string, unknown[]> };
    const text = poi.paint['text-color'];
    expect(text[0]).toBe('match');
    expect(text).toContainEqual(['restaurant', 'fast_food', 'cafe', 'bar', 'beer', 'ice_cream', 'food_court']);
    expect(text).toContain('#c77400'); // food
    expect(text[text.length - 1]).toBe('#5c5c5c'); // other amenities
  });
});

describe('live colour updates', () => {
  const recorder = () => {
    const calls: [string, string, unknown][] = [];
    return { calls, map: { setPaintProperty: (l: string, p: string, v: unknown) => calls.push([l, p, v]) } };
  };

  it('finds which colours changed', () => {
    const before = store();
    store().setColor(2, 'water', '#000001');
    store().setColor(8, 'motorway', '#000002', true);
    expect(changedColorIds(before, store()).sort()).toEqual(['c2.water', 'c8.motorway']);
  });

  it('repaints only the layers using a changed colour', () => {
    const { calls, map } = recorder();
    store().setColor(2, 'water', '#123456');
    applyColors(map, ['c2.water'], store().colorOf);
    expect(calls.map(([l, p]) => `${l}:${p}`).sort()).toEqual([
      'water:fill-color',
      'waterway-other:line-color',
      'waterway-river:line-color',
    ]);
    expect(calls.every(([, , v]) => v === '#123456')).toBe(true);
  });

  it('a road fill edit repaints ground and bridge layers with the zoom step', () => {
    const { calls, map } = recorder();
    store().setColor(8, 'primary', '#ff0000');
    applyColors(map, ['c8.primary'], store().colorOf);
    expect(calls.map(([l]) => l).sort()).toEqual(['bridge-primary', 'ground-primary']);
    expect(calls[0][2]).toEqual(['step', ['zoom'], '#f4c37d', LOW_ZOOM_BELOW, '#ff0000']);
  });

  it('a POI colour edit repaints each POI label and pin layer once', () => {
    const { calls, map } = recorder();
    store().setColor(14, 'poi-food', '#00ff00');
    applyColors(map, ['c14.poi-food', 'c14.poi-shop'], store().colorOf);
    const layers = calls.map(([l, p]) => `${l}:${p}`);
    expect(new Set(layers).size).toBe(layers.length);
    expect(layers).toContain('label-poi-r1:text-color');
    expect(layers).toContain('pin-food-and-drink:text-color');
  });

  it('every colour id maps to layers that exist in the style', () => {
    const ids = new Set(buildStyle(store().colorOf, store().pinOf).layers.map((l) => l.id));
    for (const targets of targetsByColor.values()) for (const t of targets) expect(ids.has(t.layerId), t.layerId).toBe(true);
  });
});
