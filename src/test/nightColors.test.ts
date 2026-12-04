import { beforeEach, describe, expect, it } from 'vitest';

import { parseStyle } from '../io/styleXml';
import { initialStyle, previewColors, useStyleStore } from '../state/styleStore';

/**
 * The ways OsmAnd styles give a colour its night value, cut down from
 * default.render.xml and Minimalist.render.xml.
 */
const STYLE = `<?xml version="1.0" encoding="utf-8"?>
<renderingStyle name="Night" depends="" version="1">
	<renderingConstant name="null" value="#00000000"/>
	<renderingConstant name="waterColorNight" value="#103866"/>
	<renderingAttribute name="defaultColor">
		<case attrColorValue="#E3E1D2">
			<apply_if nightMode="true" attrColorValue="#181715"/>
		</case>
	</renderingAttribute>
	<renderingAttribute name="waterColor">
		<case attrColorValue="#AAD3DF"/>
	</renderingAttribute>
	<renderingAttribute name="motorwayRoadColor">
		<case nightMode="true" attrColorValue="#7A4006"/>
		<case attrColorValue="#A098B0"/>
	</renderingAttribute>
	<renderingAttribute name="motorwayRoadLowZoomColor">
		<case attrColorValue="$motorwayRoadColor"/>
	</renderingAttribute>
	<renderingAttribute name="trunkRoadColor">
		<case attrColorValue="#F9B29C"/>
	</renderingAttribute>
	<renderingAttribute name="woodColor">
		<case nightMode="true" attrColorValue="#192E33"/>
		<case attrColorValue="#ADD19E"/>
	</renderingAttribute>
	<renderingAttribute name="openNatureColorNight">
		<case attrColorValue="$woodColor"/>
	</renderingAttribute>
	<renderingAttribute name="grassColor">
		<case attrColorValue="#CDEBB0"/>
	</renderingAttribute>
	<renderingAttribute name="heathColor">
		<case attrColorValue="#D6D99F"/>
	</renderingAttribute>
	<polygon>
		<switch>
			<case tag="landuse" value="grass" color="$grassColor"/>
			<case tag="natural" value="heath" color="$heathColor"/>
			<apply_if nightMode="true" color="$openNatureColorNight"/>
		</switch>
	</polygon>
</renderingStyle>
`;

const store = () => useStyleStore.getState();
const doc = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');
const nightOf = (xml: string, attrName: string) =>
  doc(xml).querySelector(`renderingAttribute[name="${attrName}"] > case[nightMode="true"]`)?.getAttribute('attrColorValue');

beforeEach(() => useStyleStore.setState(initialStyle()));

describe('night colours: import', () => {
  it('reads every kind of night value', () => {
    const p = parseStyle(STYLE);
    expect(p.night['c8.motorway']).toBe('#7a4006'); // own nightMode case
    expect(p.night['c1.land']).toBe('#181715'); // apply_if inside the day case
    expect(p.night['c2.water']).toBe('#103866'); // a companion `…Night` constant
    expect(p.night['c3.grass']).toBe('#192e33'); // the rule's night apply_if, through two links
    expect(p.lowZoomNight['c8.motorway']).toBe('#7a4006'); // a day link: the linked colour's night
    expect(p.night['c8.trunk']).toBe('#f9b29c'); // no night value: the day colour, as OsmAnd shows it
  });

  it('marks night colours shared with other colours', () => {
    const p = parseStyle(STYLE);
    expect(p.nightShared).toEqual(expect.arrayContaining(['c3.grass', 'c3.heath']));
    expect(p.nightShared).not.toContain('c8.motorway');
    store().importXml('night.render.xml', STYLE);
    expect(store().nightShared['c3.grass']).toBe(true);
  });
});

describe('night colours: export', () => {
  it('writes night edits where the style keeps them and leaves the day alone', () => {
    store().importXml('night.render.xml', STYLE);
    store().setColor(8, 'motorway', '#111111', false, true);
    store().setColor(1, 'land', '#222222', false, true);
    store().setColor(2, 'water', '#333333', false, true);
    const out = store().exportXml();
    expect(nightOf(out, 'motorwayRoadColor')).toBe('#111111');
    expect(doc(out).querySelector('renderingAttribute[name="defaultColor"] apply_if')?.getAttribute('attrColorValue')).toBe('#222222');
    expect(doc(out).querySelector('renderingConstant[name="waterColorNight"]')?.getAttribute('value')).toBe('#333333');
    expect(out).toContain('attrColorValue="#A098B0"');
    expect(out).not.toContain('osmEditor.c8.motorway.night');
  });

  it('adds a night case to a colour that has none', () => {
    store().importXml('night.render.xml', STYLE);
    store().setColor(8, 'trunk', '#445566', false, true);
    const out = store().exportXml();
    expect(nightOf(out, 'trunkRoadColor')).toBe('#445566');
    expect(doc(out).querySelector('renderingAttribute[name="trunkRoadColor"] > case:not([nightMode])')?.getAttribute('attrColorValue')).toBe('#F9B29C');
    useStyleStore.setState(initialStyle());
    store().importXml('night.render.xml', out);
    expect(store().colorOf(8, 'trunk', false, true)).toBe('#445566');
    expect(store().colorOf(8, 'trunk')).toBe('#f9b29c');
  });

  it('changes a shared night colour at its source', () => {
    store().importXml('night.render.xml', STYLE);
    store().setColor(3, 'grass', '#0a0b0c', false, true);
    const out = store().exportXml();
    // grass and heath both use openNatureColorNight, which links woodColor
    expect(parseStyle(out).night['c3.heath']).toBe('#0a0b0c');
  });

  it('saves night colours the style has no place for as editor constants', () => {
    store().importXml('night.render.xml', STYLE);
    store().setColor(17, 'route', '#123123', false, true);
    expect(store().exportXml()).toContain('name="osmEditor.c17.route.night" value="#123123"');
  });
});

describe('night colours: editor', () => {
  it('keeps day and night apart and switches what is shown', () => {
    const day = store().colorOf(2, 'water');
    store().setNightMode(true);
    expect(store().shownColor(2, 'water')).toBe('#103866');
    store().setShownColor(2, 'water', '#010203');
    expect(store().colorOf(2, 'water', false, true)).toBe('#010203');
    expect(store().colorOf(2, 'water')).toBe(day);
    expect(store().previewColorOf(2, 'water')).toBe('#010203');
    expect(previewColors(store()).standard).toBe(store().night);
    store().setNightMode(false);
    expect(store().shownColor(2, 'water')).toBe(day);
    expect(previewColors(store()).standard).toBe(store().standard);
  });

  it('road names default to light text on a dark outline at night', () => {
    expect(store().colorOf(12, 'rl-secondary', false, true)).toBe('#fff6cc');
    expect(store().colorOf(12, 'rl-halo', false, true)).toBe('#0b1019');
  });

  it('resetCategory resets the night colours too', () => {
    store().setColor(2, 'water', '#010203', false, true);
    store().resetCategory(2);
    expect(store().colorOf(2, 'water', false, true)).toBe('#103866');
  });
});
