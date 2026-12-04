import { describe, expect, it } from 'vitest';

import { pinTypesOf } from '../data/pins';
import { sectionsWithSubgroups, subgroupsOf } from '../data/pinSubgroups';

describe('pin sub-groups', () => {
  it('split each big section without losing or repeating a type', () => {
    for (const s of sectionsWithSubgroups) {
      const types = pinTypesOf(s);
      expect(types.length, s).toBeGreaterThan(0);
      const split = subgroupsOf(s, types).flatMap(([, list]) => list.map((t) => t.id));
      expect([...split].sort(), s).toEqual(types.map((t) => t.id).sort());
    }
  });

  it('puts types where people would look for them, with few left over', () => {
    const groupOf = (section: string, id: string) =>
      subgroupsOf(section, pinTypesOf(section)).find(([, l]) => l.some((t) => t.id === id))?.[0];
    expect(groupOf('other-amenities', 'amenity=atm')).toBe('Money & banking');
    expect(groupOf('other-amenities', 'office=lawyer')).toBe('Offices');
    expect(groupOf('other-amenities', 'office=diplomatic')).toBe('Government & community');
    expect(groupOf('shops', 'shop=supermarket')).toBe('Food & drink');
    expect(groupOf('shops', 'craft=plumber')).toBe('Crafts & trades');
    expect(groupOf('sport-leisure', 'playground=swing')).toBe('Playgrounds');
    expect(groupOf('traffic-transportation', 'amenity=parking')).toBe('Cars, fuel & parking');
    for (const s of sectionsWithSubgroups) {
      const other = subgroupsOf(s, pinTypesOf(s)).find(([t]) => t === 'Other')?.[1].length ?? 0;
      expect(other, s).toBeLessThanOrEqual(15);
    }
  });

  it('leaves small sections as one group', () => {
    expect(subgroupsOf('food-and-drink', pinTypesOf('food-and-drink'))).toHaveLength(1);
  });
});
