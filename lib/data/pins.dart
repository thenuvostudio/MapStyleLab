/// Pin (POI icon) settings shown on the desktop Pins cards.
///
/// ASSUMPTION: the MVP keeps a fixed sample of pin types per category, after
/// the osmand-style-editor_v7 Pins tab. They are not read from or written to
/// the style XML yet; only colours are.
library;

/// One pin category, e.g. "Food & drink".
class PinCategory {
  const PinCategory(this.id, this.label, this.colorId);

  final String id;
  final String label;

  /// Colour of the category's pins, as `<category>.<key>` in the style
  /// (e.g. `14.poi-food`), so pins follow colour edits.
  final String colorId;
}

/// One pin type (sub-category), e.g. "Café".
class PinType {
  const PinType(this.id, this.label, this.category, this.pinZoom,
      [this.nameZoom = noName, this.on = true]);

  /// The OSM tag, e.g. `amenity=cafe`; unique.
  final String id;
  final String label;
  final String category;

  /// Default zoom level the pin starts to appear from.
  final int pinZoom;

  /// Default zoom level its name starts to appear from; [noName] = never.
  final int nameZoom;
  final bool on;

  static const int noName = 23;
}

/// Zoom levels a pin can start from.
const int pinZoomMin = 10;
const int pinZoomMax = 21;

/// The "My markers" category, shown in its own group on the basic card.
const String markersCategory = 'markers';

const List<PinCategory> pinCategories = [
  PinCategory('food', 'Food & drink', '14.poi-food'),
  PinCategory('big', 'Big stores', '14.poi-shop'),
  PinCategory('grocery', 'Groceries', '14.poi-shop'),
  PinCategory('amenity', 'Other amenities', '14.poi-amenity'),
  PinCategory('parking', 'Parking', '17.route'),
  PinCategory('road', 'Road signs & traffic', '17.oneway'),
  PinCategory('water', 'Drinking water & toilets', '14.poi-accom'),
  PinCategory('tourism', 'Tourism & lodging', '14.poi-tourism'),
  PinCategory('historic', 'Historic', '14.poi-historic'),
  PinCategory(markersCategory, 'My markers', '17.marker'),
];

const List<PinType> pinTypes = [
  PinType('amenity=restaurant', 'Restaurant', 'food', 14, 16),
  PinType('amenity=cafe', 'Café', 'food', 15, 16),
  PinType('amenity=fast_food', 'Fast food', 'food', 15, 17),
  PinType('amenity=pub', 'Pub', 'food', 13, 15),
  PinType('amenity=bar', 'Bar', 'food', 16, 17),
  PinType('amenity=ice_cream', 'Ice cream', 'food', 16, 17),
  PinType('shop=supermarket', 'Supermarket', 'big', 12, 14),
  PinType('shop=mall', 'Mall', 'big', 11, 13),
  PinType('shop=department_store', 'Department store', 'big', 13, 15),
  PinType('shop=convenience', 'Convenience store', 'grocery', 14, 16),
  PinType('shop=bakery', 'Bakery', 'grocery', 15, 16),
  PinType('shop=butcher', 'Butcher', 'grocery', 16, 17),
  PinType('shop=greengrocer', 'Greengrocer', 'grocery', 16, 17),
  PinType('amenity=library', 'Library', 'amenity', 13, 15),
  PinType('amenity=post_office', 'Post office', 'amenity', 14, 16),
  PinType('amenity=bank', 'Bank', 'amenity', 15, 16),
  PinType('amenity=pharmacy', 'Pharmacy', 'amenity', 14, 16),
  PinType('amenity=parking', 'Car parking', 'parking', 13, 15),
  PinType('amenity=bicycle_parking', 'Bicycle parking', 'parking', 16, 17),
  PinType('amenity=charging_station', 'EV charging station', 'parking', 13, 15),
  PinType('amenity=parking_space', 'Disabled parking space', 'parking', 17, 18),
  PinType('highway=traffic_signals', 'Traffic lights', 'road', 15),
  PinType('highway=crossing', 'Pedestrian crossing', 'road', 16),
  PinType('highway=speed_camera', 'Speed camera', 'road', 12),
  PinType('barrier=toll_booth', 'Toll booth / toll gantry', 'road', 11, 13),
  PinType('amenity=drinking_water', 'Drinking water', 'water', 16, 17),
  PinType('amenity=toilets', 'Toilets', 'water', 14, 16),
  PinType('amenity=fountain', 'Fountain', 'water', 15, 17),
  PinType('tourism=hotel', 'Hotel', 'tourism', 12, 14),
  PinType('tourism=museum', 'Museum', 'tourism', 11, 13),
  PinType('tourism=viewpoint', 'Viewpoint', 'tourism', 10, 12),
  PinType('tourism=camp_site', 'Camp site', 'tourism', 10, 12),
  PinType('historic=monument', 'Monument', 'historic', 13, 15),
  PinType('historic=castle', 'Castle', 'historic', 10, 11),
  PinType('historic=memorial', 'Memorial', 'historic', 15, 16, false),
  PinType('marker', 'My markers', markersCategory, 10),
];

/// What each zoom level shows, for group titles.
String zoomPlace(int z) => switch (z) {
      <= 12 => 'city',
      <= 14 => 'neighbourhood',
      15 => 'district',
      16 => 'a few blocks',
      17 => 'street',
      _ => 'building',
    };
