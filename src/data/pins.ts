/**
 * Pin (POI icon) settings shown on the Pins cards (ported from
 * lib/data/pins.dart). Saved in the style XML next to the colours, as
 * `osmEditor.pin.<id>` constants (see io/styleXml.ts).
 */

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

function pin(id: string, label: string, category: string, pinZoom: number, nameZoom = NO_NAME, on = true): PinType {
  return { id, label, category, pinZoom, nameZoom, on };
}

export const pinCategories: readonly PinCategory[] = [
  { id: 'food', label: 'Food & drink', colorId: '14.poi-food' },
  { id: 'big', label: 'Big stores', colorId: '14.poi-shop' },
  { id: 'grocery', label: 'Groceries', colorId: '14.poi-shop' },
  { id: 'amenity', label: 'Other amenities', colorId: '14.poi-amenity' },
  { id: 'parking', label: 'Parking', colorId: '17.route' },
  { id: 'road', label: 'Road signs & traffic', colorId: '17.oneway' },
  { id: 'water', label: 'Drinking water & toilets', colorId: '14.poi-accom' },
  { id: 'tourism', label: 'Tourism & lodging', colorId: '14.poi-tourism' },
  { id: 'historic', label: 'Historic', colorId: '14.poi-historic' },
  { id: markersCategory, label: 'My markers', colorId: '17.marker' },
];

export const pinTypes: readonly PinType[] = [
  pin('amenity=restaurant', 'Restaurant', 'food', 14, 16),
  pin('amenity=cafe', 'Café', 'food', 15, 16),
  pin('amenity=fast_food', 'Fast food', 'food', 15, 17),
  pin('amenity=pub', 'Pub', 'food', 13, 15),
  pin('amenity=bar', 'Bar', 'food', 16, 17),
  pin('amenity=ice_cream', 'Ice cream', 'food', 16, 17),
  pin('shop=supermarket', 'Supermarket', 'big', 12, 14),
  pin('shop=mall', 'Mall', 'big', 11, 13),
  pin('shop=department_store', 'Department store', 'big', 13, 15),
  pin('shop=convenience', 'Convenience store', 'grocery', 14, 16),
  pin('shop=bakery', 'Bakery', 'grocery', 15, 16),
  pin('shop=butcher', 'Butcher', 'grocery', 16, 17),
  pin('shop=greengrocer', 'Greengrocer', 'grocery', 16, 17),
  pin('amenity=library', 'Library', 'amenity', 13, 15),
  pin('amenity=post_office', 'Post office', 'amenity', 14, 16),
  pin('amenity=bank', 'Bank', 'amenity', 15, 16),
  pin('amenity=pharmacy', 'Pharmacy', 'amenity', 14, 16),
  pin('amenity=parking', 'Car parking', 'parking', 13, 15),
  pin('amenity=bicycle_parking', 'Bicycle parking', 'parking', 16, 17),
  pin('amenity=charging_station', 'EV charging station', 'parking', 13, 15),
  pin('amenity=parking_space', 'Disabled parking space', 'parking', 17, 18),
  pin('highway=traffic_signals', 'Traffic lights', 'road', 15),
  pin('highway=crossing', 'Pedestrian crossing', 'road', 16),
  pin('highway=speed_camera', 'Speed camera', 'road', 12),
  pin('barrier=toll_booth', 'Toll booth / toll gantry', 'road', 11, 13),
  pin('amenity=drinking_water', 'Drinking water', 'water', 16, 17),
  pin('amenity=toilets', 'Toilets', 'water', 14, 16),
  pin('amenity=fountain', 'Fountain', 'water', 15, 17),
  pin('tourism=hotel', 'Hotel', 'tourism', 12, 14),
  pin('tourism=museum', 'Museum', 'tourism', 11, 13),
  pin('tourism=viewpoint', 'Viewpoint', 'tourism', 10, 12),
  pin('tourism=camp_site', 'Camp site', 'tourism', 10, 12),
  pin('historic=monument', 'Monument', 'historic', 13, 15),
  pin('historic=castle', 'Castle', 'historic', 10, 11),
  pin('historic=memorial', 'Memorial', 'historic', 15, 16, false),
  pin('marker', 'My markers', markersCategory, 10),
];

export const pinTypesOf = (category: string): PinType[] => pinTypes.filter((t) => t.category === category);

/** What each zoom level shows, for group titles. */
export function zoomPlace(z: number): string {
  if (z <= 12) return 'city';
  if (z <= 14) return 'neighbourhood';
  if (z === 15) return 'district';
  if (z === 16) return 'a few blocks';
  if (z === 17) return 'street';
  return 'building';
}
