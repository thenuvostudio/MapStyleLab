import { beforeEach, describe, expect, it } from 'vitest';

import { NO_NAME, pinTypes } from '../data/pins';
import { parseStyle } from '../io/styleXml';
import { initialStyle, useStyleStore } from '../state/styleStore';

/** Cut down from a real OsmAnd style (Minimalist.render.xml), same structure. */
const SAMPLE = `<?xml version="1.0" encoding="utf-8"?>
<renderingStyle name="MyStyle" depends="" defaultColor="#E3E1D2" version="1">
	<renderingConstants>
		<renderingConstant name="hotelIconMinZoom" value="16"/>
		<renderingConstant name="proposedRoadColor" value="#16333333"/>
	</renderingConstants>
	<renderingAttribute name="defaultColor">
		<case noPolygons="true" attrColorValue="#00E3E1D2"/>
		<case attrColorValue="#E3E1D2">
			<apply_if nightMode="true" attrColorValue="#181715"/>
		</case>
	</renderingAttribute>
	<renderingAttribute name="motorwayRoadColor">
		<case nightMode="true" attrColorValue="#7A4006" />
		<case attrColorValue="#A098B0" />
	</renderingAttribute>
	<renderingAttribute name="motorwayRoadLowZoomColor">
		<case nightMode="true" attrColorValue="#7A4006" />
		<case attrColorValue="#B0A8C0" />
	</renderingAttribute>
	<renderingAttribute name="motorwayRoadShadowColor">
		<case nightMode="true" attrColorValue="$null" />
		<case attrColorValue="$null" />
	</renderingAttribute>
	<renderingAttribute name="woodColor">
		<case nightMode="true" attrColorValue="#3A4A2B"/>
		<case attrColorValue="#82808000"/>
	</renderingAttribute>
	<renderingAttribute name="forestColor">
		<case nightMode="true" attrColorValue="#3A4A2B"/>
		<case attrColorValue="$woodColor"/>
	</renderingAttribute>
	<text>
		<switch>
			<case minzoom="17" tag="amenity" value="cafe" textOrder="157"/>
			<case minzoom="17" tag="tourism" value="hotel"/>
			<case minzoom="25" tag="highway" value="traffic_signals" textOrder="83"/>
		</switch>
	</text>
	<point>
		<switch>
			<switch baseAppMode="car" iconOrder="80">
				<case minzoom="17" tag="amenity" value="cafe" icon="amenity_cafe"/>
				<case minzoom="18" tag="amenity" value="pub" icon="amenity_pub"/>
			</switch>
			<switch baseAppMode="bicycle">
				<case maxzoom="18" tag="amenity" value="cafe" icon="no_icon"/>
			</switch>
			<switch hideIcons="false">
				<case minzoom="17" tag="amenity" value="cafe" icon="amenity_cafe" iconVisibleSize="40"/>
				<case minzoom="15" tag="amenity" value="pub" icon="amenity_pub"/>
				<case minzoom="$hotelIconMinZoom" tag="tourism" value="hotel" icon="tourism_hotel"/>
				<case minzoom="25" tag="highway" value="traffic_signals" icon="highway_traffic_signals_map"/>
				<case minzoom="6" tag="tourism" value="viewpoint" icon="tourism_viewpoint"/>
			</switch>
		</switch>
	</point>
</renderingStyle>
`;

const store = () => useStyleStore.getState();
const fresh = () => useStyleStore.setState(initialStyle());
const doc = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');
/** Value of [attr] on the element matched by [selector]. */
const attr = (xml: string, selector: string, name: string) => doc(xml).querySelector(selector)?.getAttribute(name);
const dayCase = (attrName: string) => `renderingAttribute[name="${attrName}"] > case:not([nightMode])`;

beforeEach(fresh);

describe('OsmAnd style import', () => {
  it('reads colours from the style attributes', () => {
    const p = parseStyle(SAMPLE);
    expect(p.standard['c1.land']).toBe('#e3e1d2'); // the plain case, not the noPolygons one
    expect(p.standard['c8.motorway']).toBe('#a098b0'); // the day case, not night
    expect(p.lowZoom['c8.motorway']).toBe('#b0a8c0');
    expect(p.standard['c3.wood']).toBe('#808000'); // #aarrggbb, alpha dropped
    expect(p.standard['c8.proposed']).toBe('#333333'); // from a renderingConstant
    expect(p.standard['c9.c-motorway']).toBeUndefined(); // $null: no casing, not linked
  });

  it('reads pins from the icon and name rules', () => {
    const p = parseStyle(SAMPLE);
    expect(p.pins['amenity=cafe']).toEqual({ on: true, pinZoom: 17, nameZoom: 17 });
    // the rule for every profile wins over the car one; no name rule = no name
    expect(p.pins['amenity=pub']).toEqual({ on: true, pinZoom: 15, nameZoom: NO_NAME });
    // $hotelIconMinZoom is looked up
    expect(p.pins['tourism=hotel']).toEqual({ on: true, pinZoom: 16, nameZoom: 17 });
    // minzoom 25 = hidden; the editor's default zooms are kept for when it is turned on
    const signals = pinTypes.find((t) => t.id === 'highway=traffic_signals')!;
    expect(p.pins['highway=traffic_signals']).toEqual({ on: false, pinZoom: signals.pinZoom, nameZoom: signals.nameZoom });
    // kept within the editor's zoom range
    expect(p.pins['tourism=viewpoint']).toMatchObject({ on: true, pinZoom: 10 });
    // types the style has no rule for are left to the defaults
    expect(p.pins['amenity=bar']).toBeUndefined();
  });

  it('reports what was read and what the file lacks', () => {
    const r = store().importXml('Minimalist.render.xml', SAMPLE);
    expect(r.colors).toBe(5); // land, motorway, motorway low, wood, proposed
    expect(r.pins).toBe(5);
    expect(r.missing).toBe(171 - 5);
    expect(store().colorOf(8, 'motorway')).toBe('#a098b0');
  });
});

describe('OsmAnd style export', () => {
  it('without edits changes no style value and adds no linked colour constants', () => {
    store().importXml('Minimalist.render.xml', SAMPLE);
    const out = store().exportXml();
    expect(attr(out, dayCase('motorwayRoadColor'), 'attrColorValue')).toBe('#A098B0');
    expect(attr(out, dayCase('forestColor'), 'attrColorValue')).toBe('$woodColor');
    expect(attr(out, '[tag="tourism"][value="hotel"][icon]', 'minzoom')).toBe('$hotelIconMinZoom');
    expect(out).not.toContain('osmEditor.c8.motorway"');
    // colours the style has no place for are still remembered
    expect(out).toContain('name="osmEditor.c2.water"');
  });

  it('writes edited colours into the day value, keeping night, alpha and links', () => {
    store().importXml('Minimalist.render.xml', SAMPLE);
    store().setColor(8, 'motorway', '#123456');
    store().setColor(8, 'motorway', '#654321', true);
    store().setColor(3, 'wood', '#abcdef');
    const out = store().exportXml();

    expect(attr(out, dayCase('motorwayRoadColor'), 'attrColorValue')).toBe('#123456');
    expect(attr(out, 'renderingAttribute[name="motorwayRoadColor"] > case[nightMode]', 'attrColorValue')).toBe('#7A4006');
    expect(attr(out, dayCase('motorwayRoadLowZoomColor'), 'attrColorValue')).toBe('#654321');
    expect(attr(out, dayCase('woodColor'), 'attrColorValue')).toBe('#82abcdef');
    // forestColor still follows woodColor
    expect(attr(out, dayCase('forestColor'), 'attrColorValue')).toBe('$woodColor');

    fresh();
    store().importXml('Minimalist.render.xml', out);
    expect(store().colorOf(8, 'motorway')).toBe('#123456');
    expect(store().colorOf(8, 'motorway', true)).toBe('#654321');
    expect(store().colorOf(3, 'wood')).toBe('#abcdef');
  });

  it('writes pin and name zooms into the rules', () => {
    store().importXml('Minimalist.render.xml', SAMPLE);
    store().stepPin('amenity=cafe', -2);
    store().stepName('tourism=hotel', 1);
    store().stepPin('amenity=pub', 1);
    const out = store().exportXml();

    // the general and car rules shared the zoom, so both follow; no_icon is untouched
    const cafes = Array.from(doc(out).querySelectorAll('point [tag="amenity"][value="cafe"]'));
    expect(cafes.map((e) => [e.getAttribute('icon'), e.getAttribute('minzoom')])).toEqual([
      ['amenity_cafe', '15'],
      ['no_icon', null],
      ['amenity_cafe', '15'],
    ]);
    expect(attr(out, 'text [tag="tourism"][value="hotel"]', 'minzoom')).toBe('18');
    expect(attr(out, '[tag="tourism"][value="hotel"][icon]', 'minzoom')).toBe('$hotelIconMinZoom');
    // the car rule for pubs was set apart (18 vs 15), so it is left alone
    const pubs = Array.from(doc(out).querySelectorAll('point [tag="amenity"][value="pub"]'));
    expect(pubs.map((e) => e.getAttribute('minzoom'))).toEqual(['18', '16']);

    fresh();
    store().importXml('Minimalist.render.xml', out);
    expect(store().pinOf('amenity=cafe')).toEqual({ on: true, pinZoom: 15, nameZoom: 17 });
    expect(store().pinOf('tourism=hotel')).toEqual({ on: true, pinZoom: 16, nameZoom: 18 });
  });

  it('hides a pin and its name, and brings both back at the old zooms', () => {
    store().importXml('Minimalist.render.xml', SAMPLE);
    store().setPinsOn(['tourism=hotel'], false);
    const hidden = store().exportXml();
    expect(attr(hidden, '[tag="tourism"][value="hotel"][icon]', 'minzoom')).toBe('25');
    expect(attr(hidden, 'text [tag="tourism"][value="hotel"]', 'minzoom')).toBe('25');

    fresh();
    store().importXml('Minimalist.render.xml', hidden);
    expect(store().pinOf('tourism=hotel')).toEqual({ on: false, pinZoom: 16, nameZoom: 17 });
    store().setPinsOn(['tourism=hotel'], true);
    const shown = store().exportXml();
    expect(attr(shown, '[tag="tourism"][value="hotel"][icon]', 'minzoom')).toBe('16');
    expect(attr(shown, 'text [tag="tourism"][value="hotel"]', 'minzoom')).toBe('17');
  });

  it('turns on a pin the style hides', () => {
    store().importXml('Minimalist.render.xml', SAMPLE);
    store().setPinsOn(['highway=traffic_signals'], true);
    const out = store().exportXml();
    // it comes back at the editor's default zooms
    const signals = pinTypes.find((t) => t.id === 'highway=traffic_signals')!;
    expect(attr(out, '[tag="highway"][value="traffic_signals"][icon]', 'minzoom')).toBe(String(signals.pinZoom));
    expect(attr(out, 'text [tag="highway"][value="traffic_signals"]', 'minzoom')).toBe(String(signals.nameZoom));
  });
});
