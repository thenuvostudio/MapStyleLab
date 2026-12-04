/**
 * Colours the real map can't show yet, and why. Most are details that the
 * OpenMapTiles data doesn't carry. The UI greys these out with the reason.
 *
 * A test checks every colour is either drawn by some map layer or listed
 * here, so none is silently ignored.
 */
import type { ColorId } from './colorBindings';

const NO_BUILDING_TYPES = "The map data doesn't say what kind of building a building is.";
const NO_SUBWAY_LINES = "The map data doesn't name subway lines.";
const NO_PARKING_AREAS = "The map data has no parking areas (parking pins come with the Pins card).";

export const notShown: Readonly<Record<ColorId, string>> = {
  'c1.rural': "The map data doesn't mark rural residential areas.",

  'c4.b-industrial': NO_BUILDING_TYPES,
  'c4.b-residential': NO_BUILDING_TYPES,
  'c4.b-commercial': NO_BUILDING_TYPES,
  'c4.b-office': NO_BUILDING_TYPES,
  'c4.b-education': NO_BUILDING_TYPES,
  'c4.b-hospital': NO_BUILDING_TYPES,
  'c4.b-church': NO_BUILDING_TYPES,
  'c4.b-military': NO_BUILDING_TYPES,

  'c5.lu-port': "The map data doesn't mark port areas.",
  'c5.lu-construction': "The map data doesn't mark construction sites.",
  'c5.lu-landfill': "The map data doesn't mark landfills.",

  'c6.sports-centre': 'Sports centres are only pins in the map data, not areas.',
  'c6.resort': "The map data doesn't mark resorts.",

  'c7.parking': NO_PARKING_AREAS,
  'c7.parking-private': NO_PARKING_AREAS,
  'c7.parking-customers': NO_PARKING_AREAS,
  'c7.parking-bicycle': NO_PARKING_AREAS,
  'c7.terminal': "The map data doesn't mark airport terminals.",

  'c8.proposed': "The map data doesn't include proposed roads.",

  'c10.sac-1': "The map data doesn't include hiking difficulty.",
  'c10.sac-2': "The map data doesn't include hiking difficulty.",
  'c10.sac-3': "The map data doesn't include hiking difficulty.",

  'c11.line-1': NO_SUBWAY_LINES,
  'c11.line-2': NO_SUBWAY_LINES,
  'c11.line-3': NO_SUBWAY_LINES,
  'c11.line-4': NO_SUBWAY_LINES,
  'c11.line-5': NO_SUBWAY_LINES,
  'c11.line-6': NO_SUBWAY_LINES,
  'c11.line-7': NO_SUBWAY_LINES,
  'c11.line-8': NO_SUBWAY_LINES,
  'c11.line-9': NO_SUBWAY_LINES,
  'c11.line-10': NO_SUBWAY_LINES,
  'c11.line-11': NO_SUBWAY_LINES,
  'c11.line-12': NO_SUBWAY_LINES,
  'c11.line-13': NO_SUBWAY_LINES,

  'c13.pl-wood': "The map data doesn't name woods.",
  'c13.pl-forest': "The map data doesn't name forests.",
  'c13.pl-glacier': "The map data doesn't name glaciers.",
  'c13.pl-landuse': "The map data doesn't name land use areas.",

  'c14.poi-craft': "The map data doesn't include craft workshops.",
  'c14.poi-craft-h': "The map data doesn't include craft workshops.",

  'c15.border-zone': "The map data doesn't mark border zones.",

  'c16.acc-permit': 'The map data only marks roads with no access, not permit-only ones.',
  'c16.acc-destination': 'The map data only marks roads with no access, not destination-only ones.',
  'c16.acc-delivery': 'The map data only marks roads with no access, not delivery-only ones.',
  'c16.lit': "The map data doesn't say which roads are lit.",
  'c16.unlit': "The map data doesn't say which roads are lit.",
  'c16.surf-paved': 'Almost every road is paved, so this would outline every street. Unpaved roads are shown.',
  'c16.smooth-good': "The map data doesn't include road smoothness.",
  'c16.smooth-bad': "The map data doesn't include road smoothness.",

  'c17.ruler': 'The ruler is a measuring tool, not part of the map.',
};
