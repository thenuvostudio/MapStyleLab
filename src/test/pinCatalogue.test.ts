import { describe, expect, it } from 'vitest';

import { catalogueSource, labelOf, readPinCatalogue } from '../data/buildPinCatalogue';
import { NO_NAME } from '../data/pins';

/** Same structure as OsmAnd's default.render.xml, cut down. */
const STYLE = `<renderingStyle name="default">
	<renderingConstant name="hotelIconMinZoom" value="15"/>
	<text>
		<case minzoom="17" tag="amenity" value="cafe"/>
		<case minzoom="16" tag="tourism" value="hotel"/>
	</text>
	<point>
		<switch>
			<!-- for new OpenGL engine -->
			<case tag="osmand" value="fav" icon="fav"/>
			<!-- Car profile priority icons -->
			<switch baseAppMode="car">
				<case minzoom="15" tag="highway" value="traffic_signals" icon="traffic_signals"/>
				<case minzoom="14" tag="amenity" value="cafe" icon="amenity_cafe"/>
			</switch>
			<!-- Icons that can be hidden using hideIcons option -->
			<switch hideIcons="false">
				<!-- Accommodation -->
				<case minzoom="$hotelIconMinZoom" tag="tourism" value="hotel" icon="tourism_hotel"/>
				<!-- Food and Drink -->
				<case minzoom="16" tag="amenity" value="cafe" icon="amenity_cafe"/> <!-- a note, not a heading -->
				<case minzoom="25" tag="amenity" value="pub" icon="amenity_pub"/>
				<case tag="amenity" value="bar" icon="no_icon"/>
				<!-- Shops -->
				<case minzoom="17" tag="shop" value="locksmith" icon="shop_locksmith"/>
				<case minzoom="17" tag="craft" value="locksmith" icon="craft_locksmith"/>
				<case minzoom="17" tag="osmand_shop" value="x" icon="x"/>
			</switch>
		</switch>
	</point>
</renderingStyle>`;

const catalogue = () => readPinCatalogue(new DOMParser().parseFromString(STYLE, 'application/xml'));

describe('pin catalogue', () => {
  it('lists every POI type with an icon under its section heading, in file order', () => {
    expect(catalogue().map((e) => [e.id, e.section])).toEqual([
      ['tourism=hotel', 'Accommodation'],
      // the car rule comes first, but the section of the rule for every profile wins
      ['amenity=cafe', 'Food and Drink'],
      ['amenity=pub', 'Food and Drink'],
      ['shop=locksmith', 'Shops'],
      ['craft=locksmith', 'Shops'],
      // only in a profile section: that section, after the others
      ['highway=traffic_signals', 'Car profile priority icons'],
    ]);
  });

  it('takes the default zooms from the style', () => {
    const byId = new Map(catalogue().map((e) => [e.id, e]));
    expect(byId.get('amenity=cafe')).toMatchObject({ on: true, pinZoom: 16, nameZoom: 17 });
    expect(byId.get('tourism=hotel')).toMatchObject({ on: true, pinZoom: 15, nameZoom: 16 });
    expect(byId.get('amenity=pub')).toMatchObject({ on: false, nameZoom: NO_NAME });
    expect(byId.get('highway=traffic_signals')).toMatchObject({ on: true, pinZoom: 15, nameZoom: NO_NAME });
  });

  it('labels types by value, adding the key when a section has the same label twice', () => {
    expect(labelOf('fast_food')).toBe('Fast food');
    const labels = catalogue().map((e) => e.label);
    expect(labels).toContain('Locksmith (shop)');
    expect(labels).toContain('Locksmith (craft)');
    expect(labels).toContain('Cafe');
  });

  it('writes the generated module', () => {
    const src = catalogueSource(catalogue(), 'test.xml');
    expect(src).toContain('from test.xml');
    expect(src).toContain('["Accommodation","Food and Drink","Shops","Car profile priority icons"]');
    expect(src).toContain('["amenity=cafe", "Cafe", 1, 1, 16, 17],');
  });
});
