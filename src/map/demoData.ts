import type { FeatureCollection } from 'geojson';

/**
 * Sample route, GPX track and markers around downtown Vancouver, so the
 * category 17 colours (things the app draws, not map data) can be seen.
 */
export const demoData: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { kind: 'route' },
      geometry: {
        type: 'LineString',
        // Canada Place → Burrard St → Robson St → English Bay
        coordinates: [
          [-123.1112, 49.2884],
          [-123.1147, 49.2867],
          [-123.1188, 49.2874],
          [-123.1236, 49.2842],
          [-123.1296, 49.2878],
          [-123.1355, 49.2906],
          [-123.1405, 49.2873],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'gpx' },
      geometry: {
        type: 'LineString',
        // part of the Stanley Park seawall
        coordinates: [
          [-123.1246, 49.2930],
          [-123.1217, 49.2963],
          [-123.1262, 49.3012],
          [-123.1350, 49.3046],
          [-123.1452, 49.3079],
          [-123.1525, 49.3046],
          [-123.1558, 49.2989],
          [-123.1497, 49.2943],
        ],
      },
    },
    { type: 'Feature', properties: { kind: 'marker', name: 'Canada Place' }, geometry: { type: 'Point', coordinates: [-123.1112, 49.2884] } },
    { type: 'Feature', properties: { kind: 'marker', name: 'English Bay' }, geometry: { type: 'Point', coordinates: [-123.1405, 49.2873] } },
  ],
};
