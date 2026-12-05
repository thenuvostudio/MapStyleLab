import { describe, expect, it } from 'vitest';

import { categories, itemsOf } from '../data/categories';
import { colorId } from '../io/styleXml';
import { mapLayers } from '../map/mapLayers';
import { pickTargets, type PickedFeature, type PickTarget } from '../map/pickTargets';

const f = (layer: string, properties: Record<string, unknown> = {}): PickedFeature => ({ layer: { id: layer }, properties });
/** Targets as short strings: `c8.motorway`, `pin:amenity=cafe`. */
const ids = (targets: PickTarget[]) => targets.map((t) => (t.kind === 'color' ? t.id : `pin:${t.typeId}`));

describe('pickTargets', () => {
  it('nothing under the pointer is the land', () => {
    expect(pickTargets([], 14)).toEqual([
      { kind: 'color', id: 'c1.land', num: 1, key: 'land', label: 'Land background', categoryTitle: 'Land & background', lowZoom: false },
    ]);
  });

  it('an area gives its colour, and hides the land', () => {
    expect(pickTargets([f('landcover-park', { class: 'grass', subclass: 'park' })], 14)).toMatchObject([
      { kind: 'color', id: 'c3.park', label: 'Park', categoryTitle: 'Nature & green areas' },
    ]);
  });

  it('a layer with several colours gives them all, in order', () => {
    expect(ids(pickTargets([f('building')], 16))).toEqual(['c4.building', 'c4.building-outline']);
  });

  it('keeps top-most first, and lists each target once', () => {
    const road = mapLayers.find((l) => (l.colors['line-color'] as string | undefined) === 'c8.motorway')!.layer.id;
    const casing = mapLayers.find((l) => (l.colors['line-color'] as string | undefined) === 'c9.c-motorway')!.layer.id;
    const picked = pickTargets([f(road), f(road), f(casing), f('landcover-park', { subclass: 'park' })], 14);
    expect(ids(picked)).toEqual(['c8.motorway', 'c9.c-motorway', 'c3.park']);
  });

  it('a line with no area under it also gives the land', () => {
    expect(ids(pickTargets([f('waterway-river', { class: 'river' })], 14))).toEqual(['c2.water', 'c1.land']);
  });

  it('a POI label picks its colours by class, with a fallback', () => {
    expect(ids(pickTargets([f('label-poi-r1', { class: 'cafe' })], 16)).slice(0, 2)).toEqual(['c14.poi-food', 'c14.poi-food-h']);
    expect(ids(pickTargets([f('label-poi-r1', { class: 'school' })], 16)).slice(0, 2)).toEqual([
      'c14.poi-amenity',
      'c14.poi-amenity-h',
    ]);
  });

  it('a pin gives its pin type first, then its colours', () => {
    const picked = pickTargets([f('pin-food-and-drink', { class: 'cafe', subclass: 'cafe' })], 17);
    expect(picked[0]).toEqual({
      kind: 'pin',
      typeId: 'amenity=cafe',
      category: 'food-and-drink',
      label: 'Cafe',
      categoryTitle: 'Food and Drink',
    });
    expect(ids(picked)).toEqual(['pin:amenity=cafe', 'c14.poi-food', 'c14.poi-food-h', 'c1.land']);
  });

  it('a pin with an unknown subclass still gives its colours', () => {
    expect(ids(pickTargets([f('pin-food-and-drink', { subclass: 'nope' })], 17))[0]).toBe('c14.poi-food');
  });

  it('my markers give the marker pin and colour', () => {
    expect(ids(pickTargets([f('demo-markers', { kind: 'marker' })], 14))).toEqual(['pin:marker', 'c17.marker', 'c1.land']);
  });

  it('label halos come after the other colours', () => {
    const picked = pickTargets([f('label-road-secondary'), f('label-poi-r1', { class: 'cafe' })], 16);
    expect(ids(picked)).toEqual(['c12.rl-secondary', 'c14.poi-food', 'c12.rl-halo', 'c14.poi-food-h', 'c1.land']);
  });

  it('ignores layers the editor does not draw', () => {
    expect(ids(pickTargets([f('someone-elses-layer')], 14))).toEqual(['c1.land']);
  });

  it('road fills say Low zoom below zoom 13; other colours never do', () => {
    const road = mapLayers.find((l) => (l.colors['line-color'] as string | undefined) === 'c8.motorway')!.layer.id;
    const lowZoom = (zoom: number) =>
      Object.fromEntries(pickTargets([f(road)], zoom).map((t) => [t.kind === 'color' ? t.id : t.typeId, t.kind === 'color' && t.lowZoom]));
    expect(lowZoom(12)).toEqual({ 'c8.motorway': true, 'c1.land': false });
    expect(lowZoom(13)).toEqual({ 'c8.motorway': false, 'c1.land': false });
  });

  it('every colour of every map layer can be picked', () => {
    const known = new Set(categories.flatMap((c) => itemsOf(c).map((i) => colorId(c.num, i.key))));
    const lost = mapLayers.flatMap((l) => {
      const picked = new Set(ids(pickTargets([f(l.layer.id)], 14)));
      // plain bindings, and the fallback of `match` ones (no property set)
      const wanted = Object.values(l.colors).map((b) => (typeof b === 'string' ? b : b.fallback));
      return wanted.filter((id) => !known.has(id) || !picked.has(id)).map((id) => `${l.layer.id}: ${id}`);
    });
    expect(lost).toEqual([]);
  });
});
