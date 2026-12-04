import { describe, expect, it } from 'vitest';

import { categories, colorCountOf, hasVariants, itemsOf, parseHex } from '../data/categories';
import { catalogueRows, catalogueSections } from '../data/pinCatalogue.generated';
import { markersCategory, NO_NAME, PIN_ZOOM_MAX, PIN_ZOOM_MIN, pinCategories, pinTypes, sectionId, zoomPlace } from '../data/pins';

describe('colour data', () => {
  it('has 17 categories with the colour counts from the spec', () => {
    expect(categories.map((c) => c.num)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(categories.map(colorCountOf)).toEqual([3, 4, 14, 10, 12, 8, 8, 12, 8, 9, 16, 7, 11, 16, 5, 11, 5]);
  });

  it('keys are unique per category and every default is a valid colour', () => {
    for (const cat of categories) {
      const keys = itemsOf(cat).map((i) => i.key);
      expect(new Set(keys).size, `category ${cat.num}`).toBe(keys.length);
      for (const item of itemsOf(cat)) {
        expect(parseHex(item.defaultHex), item.key).not.toBeNull();
        if (hasVariants(cat)) expect(parseHex(item.lowZoomHex!), item.key).not.toBeNull();
        else expect(item.lowZoomHex).toBeUndefined();
      }
    }
  });

  it('only Roads (fill) has Standard / Low zoom variants', () => {
    expect(categories.filter(hasVariants).map((c) => c.num)).toEqual([8]);
    expect(categories[7].modes).toEqual(['Standard', 'Low zoom']);
  });

  it('parses hex colours', () => {
    expect(parseHex('#AaBbCc')).toBe('#aabbcc');
    expect(parseHex('aabbcc')).toBe('#aabbcc');
    expect(parseHex('  #000000 ')).toBe('#000000');
    for (const bad of ['', '#', '#abc', '#aabbc', '#aabbccd', 'ggghhh', '##aabbcc']) {
      expect(parseHex(bad), bad).toBeNull();
    }
  });
});

describe('pin data', () => {
  it('has one category per section of the style plus My markers, and unique types', () => {
    expect(pinCategories.map((c) => c.label)).toEqual([...catalogueSections, 'My markers']);
    expect(pinCategories.at(-1)?.id).toBe(markersCategory);
    expect(pinTypes).toHaveLength(catalogueRows.length + 1);
    expect(new Set(pinTypes.map((t) => t.id)).size).toBe(pinTypes.length);
    const ids = new Set(pinCategories.map((c) => c.id));
    for (const t of pinTypes) expect(ids.has(t.category), t.id).toBe(true);
    for (const c of pinCategories) expect(pinTypes.some((t) => t.category === c.id), c.id).toBe(true);
    expect(sectionId('Tourism, Entertainment')).toBe('tourism-entertainment');
  });

  it('keeps every pin type of earlier versions, so their saved settings still load', () => {
    const ids = new Set(pinTypes.map((t) => t.id));
    for (const id of [
      'amenity=restaurant', 'amenity=cafe', 'amenity=fast_food', 'amenity=pub', 'amenity=bar', 'amenity=ice_cream',
      'shop=supermarket', 'shop=mall', 'shop=department_store', 'shop=convenience', 'shop=bakery', 'shop=butcher',
      'shop=greengrocer', 'amenity=library', 'amenity=post_office', 'amenity=bank', 'amenity=pharmacy',
      'amenity=parking', 'amenity=bicycle_parking', 'amenity=charging_station', 'amenity=parking_space',
      'highway=traffic_signals', 'highway=crossing', 'highway=speed_camera', 'barrier=toll_booth',
      'amenity=drinking_water', 'amenity=toilets', 'amenity=fountain', 'tourism=hotel', 'tourism=museum',
      'tourism=viewpoint', 'tourism=camp_site', 'historic=monument', 'historic=castle', 'historic=memorial', 'marker',
    ]) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('pin category colours point at real colours', () => {
    const known = new Set(categories.flatMap((c) => itemsOf(c).map((i) => `${c.num}.${i.key}`)));
    for (const c of pinCategories) expect(known.has(c.colorId), c.colorId).toBe(true);
  });

  it('default zooms are in range and names never come before pins', () => {
    for (const t of pinTypes) {
      expect(t.pinZoom).toBeGreaterThanOrEqual(PIN_ZOOM_MIN);
      expect(t.pinZoom).toBeLessThanOrEqual(PIN_ZOOM_MAX);
      if (t.nameZoom !== NO_NAME) expect(t.nameZoom).toBeGreaterThanOrEqual(t.pinZoom);
    }
  });

  it('describes zoom levels', () => {
    expect([10, 13, 15, 16, 17, 19].map(zoomPlace)).toEqual([
      'city', 'neighbourhood', 'district', 'a few blocks', 'street', 'building',
    ]);
  });
});
