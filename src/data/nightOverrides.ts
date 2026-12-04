/**
 * Night defaults that differ from OsmAnd's default.render.xml (see
 * nightDefaults.generated.ts). OsmAnd's night road names are dark text with
 * a dark outline, which can't be read on this map's dark roads, so road
 * names get near-white text, lightly tinted like their road, on a near-black outline.
 * Night colours read from an imported style are kept as they are.
 */
export const nightOverrides: Readonly<Record<string, string>> = {
  'c12.rl-motorway': '#ffe1dc',
  'c12.rl-trunk': '#ffe6d6',
  'c12.rl-primary': '#ffeedd',
  'c12.rl-secondary': '#fff6cc',
  'c12.rl-tertiary': '#f2f6f7',
  'c12.rl-residential': '#dfe7ea',
  'c12.rl-halo': '#0b1019',
};
