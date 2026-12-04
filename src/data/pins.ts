/**
 * Pin (POI icon) settings shown on the Pins cards. The pin types and their
 * default zooms come from OsmAnd's default.render.xml (see
 * pinCatalogue.generated.ts); each comment heading of its `<point>` section
 * is a pin category. Saved in the style XML (see io/styleXml.ts).
 */
import { catalogueRows, catalogueSections } from './pinCatalogue.generated';

/** One pin category, e.g. "Food & drink". */
export interface PinCategory {
  readonly id: string;
  readonly label: string;
  /** Colour of the category's pins, as `<category>.<key>` (e.g. `14.poi-food`). */
  readonly colorId: string;
}

/** One pin type (sub-category), e.g. "Café". */
export interface PinType {
  /** The OSM tag, e.g. `amenity=cafe`; unique. */
  readonly id: string;
  readonly label: string;
  readonly category: string;
  /** Default zoom level the pin starts to appear from. */
  readonly pinZoom: number;
  /** Default zoom level its name starts to appear from; {@link NO_NAME} = never. */
  readonly nameZoom: number;
  readonly on: boolean;
}

/** `nameZoom` of a pin type whose name is never shown. */
export const NO_NAME = 23;

/** Zoom levels a pin can start from. */
export const PIN_ZOOM_MIN = 10;
export const PIN_ZOOM_MAX = 21;

/** The "My markers" category, shown in its own group on the basic card. */
export const markersCategory = 'markers';

/** Colour (`<category>.<key>`) of each section's pins; others use the amenity colour. */
const sectionColor: Readonly<Record<string, string>> = {
  Natural: '3.reserve',
  'Emergency + Health': '14.poi-amenity',
  'Traffic + Transportation': '17.oneway',
  Accommodation: '14.poi-accom',
  'Tourism, Entertainment': '14.poi-tourism',
  'Sport, leisure': '14.poi-sport',
  'Other amenities': '14.poi-amenity',
  'Food and Drink': '14.poi-food',
  Shops: '14.poi-shop',
  'Passable barriers': '17.oneway',
  'Impassable barriers': '17.oneway',
  'Public transport mode icons': '11.rail',
  'Car profile priority icons': '17.oneway',
  'Pedestrian profile priority icons': '11.rail',
};

/** `Food and Drink` → `food-and-drink`. */
export const sectionId = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const pinCategories: readonly PinCategory[] = [
  ...catalogueSections.map((heading) => ({
    id: sectionId(heading),
    label: heading,
    colorId: sectionColor[heading] ?? '14.poi-amenity',
  })),
  { id: markersCategory, label: 'My markers', colorId: '17.marker' },
];

/** Sections left off the basic Pins card (still on the advanced one). */
const ADVANCED_ONLY = new Set([
  'Passable barriers',
  'Impassable barriers',
  'Public transport mode icons',
  'Car profile priority icons',
  'Pedestrian profile priority icons',
].map(sectionId));

/** The categories with a row on the basic Pins card. */
export const basicPinCategories: readonly PinCategory[] = pinCategories.filter((c) => !ADVANCED_ONLY.has(c.id));

export const pinTypes: readonly PinType[] = [
  ...catalogueRows.map(([id, label, section, on, pinZoom, nameZoom]) => ({
    id,
    label,
    category: sectionId(catalogueSections[section]),
    pinZoom,
    nameZoom,
    on: on === 1,
  })),
  { id: 'marker', label: 'My markers', category: markersCategory, pinZoom: 10, nameZoom: NO_NAME, on: true },
];

const typesByCategory = new Map<string, PinType[]>();
for (const t of pinTypes) typesByCategory.set(t.category, [...(typesByCategory.get(t.category) ?? []), t]);

export const pinTypesOf = (category: string): PinType[] => typesByCategory.get(category) ?? [];

/** What each zoom level shows, for group titles. */
export function zoomPlace(z: number): string {
  if (z <= 12) return 'city';
  if (z <= 14) return 'neighbourhood';
  if (z === 15) return 'district';
  if (z === 16) return 'a few blocks';
  if (z === 17) return 'street';
  return 'building';
}
