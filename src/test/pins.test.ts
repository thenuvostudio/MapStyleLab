import { expression, featureFilter, latest, validateStyleMin, type FilterSpecification } from '@maplibre/maplibre-gl-style-spec';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_NAME, pinTypes } from '../data/pins';
import { buildStyle } from '../map/buildStyle';
import { addPinIcon, letterColor, refreshPinIcons } from '../map/pinIcons';
import {
  applyPins,
  markerFilter,
  pinImageId,
  pinnedSubclasses,
  pinSubclass,
  poiNameField,
  poiPinCategories,
  poiPinFilter,
  unavailablePins,
} from '../map/pinLayers';
import { initialStyle, useStyleStore } from '../state/styleStore';

const store = () => useStyleStore.getState();
const pinOf = (id: string) => store().pinOf(id);

beforeEach(() => useStyleStore.setState(initialStyle()));

/** Whether a POI point of [subclass] passes [filter] at [zoom], as MapLibre evaluates it. */
function passes(filter: FilterSpecification, zoom: number, properties: Record<string, unknown>): boolean {
  return featureFilter(filter, 'test').filter({ zoom }, { type: 1, properties } as never);
}
const poi = (subclass: string) => ({ subclass, class: subclass, name: `A ${subclass}` });

/** The name a POI gets from a text-field value at [zoom]. */
function nameAt(field: unknown, zoom: number, subclass: string): string {
  if (field === '') return '';
  const parsed = expression.createPropertyExpression(field, 'text-field', latest.layout_symbol['text-field'] as never);
  if (parsed.result !== 'success') throw new Error(JSON.stringify(parsed.value));
  return String(parsed.value.evaluate({ zoom }, { type: 1, properties: poi(subclass) } as never));
}

describe('pin coverage', () => {
  it('every pin type is on the map or listed as unavailable, never both (markers aside)', () => {
    const poiTypes = pinTypes.filter((t) => t.id !== 'marker');
    expect(poiTypes.filter((t) => !(t.id in pinSubclass) && !(t.id in unavailablePins))).toEqual([]);
    expect(poiTypes.filter((t) => t.id in pinSubclass && t.id in unavailablePins)).toEqual([]);
    expect(Object.keys(unavailablePins).sort()).toEqual([
      'amenity=fountain',
      'amenity=parking_space',
      'highway=crossing',
      'highway=speed_camera',
      'highway=traffic_signals',
      'historic=memorial',
    ]);
  });

  it('plain POI labels skip subclasses that pins cover', () => {
    const style = buildStyle(store().colorOf, pinOf);
    const r1 = style.layers.find((l) => l.id === 'label-poi-r1') as { filter: FilterSpecification };
    expect(passes(r1.filter, 16, { ...poi('cafe'), rank: 3 })).toBe(false);
    expect(passes(r1.filter, 16, { ...poi('school'), rank: 3 })).toBe(true);
    expect(pinnedSubclasses).toContain('cafe');
  });

  it('has one pin layer per category with map data', () => {
    expect(poiPinCategories).toEqual(['food', 'big', 'grocery', 'amenity', 'parking', 'road', 'water', 'tourism', 'historic']);
  });
});

describe('which pins show', () => {
  it('shows each type from its own zoom', () => {
    const f = poiPinFilter('food', pinOf); // restaurant 14, cafe 15
    expect(passes(f, 13, poi('restaurant'))).toBe(false);
    expect(passes(f, 14, poi('restaurant'))).toBe(true);
    expect(passes(f, 14, poi('cafe'))).toBe(false);
    expect(passes(f, 15, poi('cafe'))).toBe(true);
    expect(passes(f, 18, poi('supermarket'))).toBe(false); // another category
  });

  it('follows toggles and zoom steps', () => {
    store().setPinsOn(['amenity=cafe'], false);
    store().stepPin('amenity=restaurant', 2); // 14 → 16
    const f = poiPinFilter('food', pinOf);
    expect(passes(f, 20, poi('cafe'))).toBe(false);
    expect(passes(f, 15, poi('restaurant'))).toBe(false);
    expect(passes(f, 16, poi('restaurant'))).toBe(true);
  });

  it('a category with every type off shows nothing', () => {
    store().setPinsOn(['tourism=hotel', 'tourism=museum', 'tourism=viewpoint', 'tourism=camp_site'], false);
    expect(passes(poiPinFilter('tourism', pinOf), 20, poi('hotel'))).toBe(false);
  });

  it('only point features are pins', () => {
    const f = poiPinFilter('food', pinOf);
    expect(featureFilter(f, 't').filter({ zoom: 18 }, { type: 3, properties: poi('restaurant') } as never)).toBe(false);
  });

  it('My markers follow their toggle and zoom', () => {
    const marker = { kind: 'marker', name: 'Canada Place' };
    expect(passes(markerFilter(pinOf), 10, marker)).toBe(true);
    store().stepPin('marker', 3);
    expect(passes(markerFilter(pinOf), 12, marker)).toBe(false);
    expect(passes(markerFilter(pinOf), 13, marker)).toBe(true);
    store().setPinsOn(['marker'], false);
    expect(passes(markerFilter(pinOf), 20, marker)).toBe(false);
  });
});

describe('pin names', () => {
  it('show from each type’s name zoom', () => {
    const field = poiNameField('food', pinOf); // restaurant 16, fast food 17
    expect(nameAt(field, 15, 'restaurant')).toBe('');
    expect(nameAt(field, 16, 'restaurant')).toBe('A restaurant');
    expect(nameAt(field, 16, 'fast_food')).toBe('');
    expect(nameAt(field, 17, 'fast_food')).toBe('A fast_food');
  });

  it('follow name steps, and never show for types without names', () => {
    store().stepName('amenity=restaurant', 2);
    expect(nameAt(poiNameField('food', pinOf), 17, 'restaurant')).toBe('');
    expect(nameAt(poiNameField('food', pinOf), 18, 'restaurant')).toBe('A restaurant');
    expect(pinOf('highway=traffic_signals').nameZoom).toBe(NO_NAME);
  });

  it('no names at all is an empty text field', () => {
    const ids = pinTypes.filter((t) => t.category === 'water').map((t) => t.id);
    store().setPinsOn(ids, false);
    expect(poiNameField('water', pinOf)).toBe('');
  });

  it('the style stays valid with any pin settings', () => {
    store().setPinsOn(pinTypes.map((t) => t.id), false);
    expect(validateStyleMin(buildStyle(store().colorOf, pinOf) as never).map((e) => e.message)).toEqual([]);
    store().setPinsOn(pinTypes.map((t) => t.id), true);
    store().stepName('marker', 0);
    expect(validateStyleMin(buildStyle(store().colorOf, pinOf) as never).map((e) => e.message)).toEqual([]);
  });
});

describe('live pin updates', () => {
  it('sets every pin layer’s filter, and names where the layer has them', () => {
    const filters: string[] = [];
    const layouts: string[] = [];
    applyPins({ setFilter: (l) => filters.push(l), setLayoutProperty: (l, p) => layouts.push(`${l}:${p}`) }, pinOf);
    expect(filters).toEqual([...poiPinCategories.map((c) => `pin-${c}`), 'demo-markers', 'demo-marker-names']);
    expect(layouts).toContain('pin-food:text-field');
    expect(layouts).toContain('demo-marker-names:text-field');
    expect(layouts).not.toContain('demo-markers:text-field');
  });
});

describe('pin icons', () => {
  const drawn: { fill: string[]; text: string[] } = { fill: [], text: [] };
  beforeEach(() => {
    drawn.fill = [];
    drawn.text = [];
    const ctx = {
      set fillStyle(v: string) {
        drawn.fill.push(v);
      },
      beginPath() {},
      arc() {},
      fill() {},
      stroke() {},
      fillText(t: string) {
        drawn.text.push(t);
      },
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  });
  afterEach(() => vi.restoreAllMocks());

  const fakeIconMap = () => {
    const images = new Map<string, unknown>();
    return {
      images,
      updated: [] as string[],
      hasImage: (id: string) => images.has(id),
      addImage: (id: string, img: unknown) => images.set(id, img),
      updateImage(id: string) {
        this.updated.push(id);
      },
    };
  };

  it('draws a disc in the category colour with the initial', () => {
    const map = fakeIconMap();
    expect(addPinIcon(map, pinImageId('amenity=cafe'), store().colorOf)).toBe(true);
    expect(drawn.fill[0]).toBe(store().colorOf(14, 'poi-food'));
    expect(drawn.text).toEqual(['C']);
    expect(addPinIcon(map, 'school', store().colorOf)).toBe(false); // not a pin icon
  });

  it('redraws only the icons of a changed colour', () => {
    const map = fakeIconMap();
    addPinIcon(map, pinImageId('amenity=cafe'), store().colorOf);
    addPinIcon(map, pinImageId('tourism=hotel'), store().colorOf);
    store().setColor(14, 'poi-food', '#123456');
    expect(refreshPinIcons(map, ['c14.poi-food'], store().colorOf)).toBe(1);
    expect(map.updated).toEqual([pinImageId('amenity=cafe')]);
    expect(drawn.fill).toContain('#123456');
  });

  it('picks a readable letter colour', () => {
    expect(letterColor('#ffffff')).toBe('#333333');
    expect(letterColor('#202020')).toBe('#ffffff');
  });
});
