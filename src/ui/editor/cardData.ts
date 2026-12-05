import { categories, colorCountOf } from '../../data/categories';

/** Tints of the edit cards (the app's panel tints): Pins, Colors. */
export const CARD_TINTS = ['#c97b4a', '#d8c3a0'] as const;

/** (category, key, label) of the colours on the basic Colors card. */
export const basicColorGroups: readonly (readonly [title: string, items: readonly (readonly [number, string, string])[]])[] = [
  [
    'Base map',
    [
      [1, 'land', 'Land'],
      [2, 'water', 'Water'],
      [3, 'wood', 'Forest / wood'],
      [3, 'park', 'Park'],
      [4, 'building', 'Buildings'],
    ],
  ],
  [
    'Roads & transit',
    [
      [8, 'motorway', 'Motorway'],
      [8, 'primary', 'Primary'],
      [8, 'secondary', 'Secondary'],
      [8, 'residential', 'Minor roads'],
      [11, 'rail', 'Rail'],
    ],
  ],
  [
    'Labels & boundaries',
    [
      [13, 'pl-city', 'Place labels'],
      [2, 'water-label', 'Water labels'],
      [15, 'admin-inner', 'Admin boundary'],
    ],
  ],
];

export const basicColorCount = basicColorGroups.reduce((n, [, items]) => n + items.length, 0);
export const allColorCount = categories.reduce((n, c) => n + colorCountOf(c), 0);

/** `data-row` of a pin type's row on the advanced Pins card. */
export const pinRowKey = (typeId: string): string => `pin:${typeId}`;
