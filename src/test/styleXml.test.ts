import { beforeEach, describe, expect, it } from 'vitest';

import { categories, colorCountOf, hasVariants, itemsOf } from '../data/categories';
import { NO_NAME, pinTypes } from '../data/pins';
import { DEFAULT_FILE_NAME, formatPinValue, parsePinValue } from '../io/styleXml';
import { initialStyle, useStyleStore } from '../state/styleStore';

/** Day colours; every one is saved again for night. */
const COLOR_CONSTANTS = 159 + 12;
const ALL_COLOR_CONSTANTS = COLOR_CONSTANTS * 2;
const PIN_CONSTANTS = pinTypes.length;
/** The saved value of [id]'s default settings. */
const defaultValue = (id: string) => formatPinValue(pinTypes.find((t) => t.id === id)!);
const defaultPin = (id: string) => {
  const t = pinTypes.find((p) => p.id === id)!;
  return { on: t.on, pinZoom: t.pinZoom, nameZoom: t.nameZoom };
};

const store = () => useStyleStore.getState();
const fresh = () => useStyleStore.setState(initialStyle());
const constantsIn = (xml: string) =>
  new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagName('renderingConstant');

beforeEach(fresh);

describe('pin values', () => {
  it('formats and parses', () => {
    expect(formatPinValue({ on: true, pinZoom: 14, nameZoom: 16 })).toBe('on,14,16');
    expect(formatPinValue({ on: false, pinZoom: 10, nameZoom: NO_NAME })).toBe('off,10,none');
    expect(parsePinValue('on,14,16')).toEqual({ on: true, pinZoom: 14, nameZoom: 16 });
    expect(parsePinValue(' OFF , 10 , none ')).toEqual({ on: false, pinZoom: 10, nameZoom: NO_NAME });
    // a name before its pin is moved to the pin's level; past the last level is clamped
    expect(parsePinValue('on,15,12')).toEqual({ on: true, pinZoom: 15, nameZoom: 15 });
    expect(parsePinValue('on,15,40')).toEqual({ on: true, pinZoom: 15, nameZoom: 21 });
  });

  it('rejects bad values', () => {
    for (const bad of [null, '', 'on', 'on,14', 'yes,14,16', 'on,9,16', 'on,22,none', 'on,x,16', 'on,14,y', 'on,14,16,1']) {
      expect(parsePinValue(bad), String(bad)).toBeNull();
    }
  });
});

describe('style XML', () => {
  it('export contains every colour and pin and is well-formed', () => {
    const xml = store().exportXml();
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.documentElement.nodeName).toBe('renderingStyle');
    expect(doc.documentElement.getAttribute('name')).toBe('MapStyleLab');
    const total = categories.reduce((n, c) => n + colorCountOf(c) * (hasVariants(c) ? 2 : 1), 0);
    expect(total).toBe(COLOR_CONSTANTS);
    expect(constantsIn(xml)).toHaveLength(ALL_COLOR_CONSTANTS + PIN_CONSTANTS);
    expect(xml).toContain('name="osmEditor.c2.water" value="#aad3df"');
    expect(xml).toContain('name="osmEditor.c8.motorway.lowZoom" value="#e66e89"');
    // night colours default to OsmAnd's
    expect(xml).toContain('name="osmEditor.c2.water.night" value="#103866"');
    expect(xml).toContain('name="osmEditor.c8.motorway.lowZoom.night" value="#b44036"');
    for (const id of ['amenity=restaurant', 'highway=traffic_signals', 'historic=memorial', 'marker']) {
      expect(xml).toContain(`name="osmEditor.pin.${id}" value="${defaultValue(id)}"`);
    }
  });

  it('export → import round-trips every edited colour and pin', () => {
    let n = 0;
    const hex = (v: number) => `#${(v & 0xffffff).toString(16).padStart(6, '0')}`;
    for (const cat of categories) {
      for (const item of itemsOf(cat)) {
        store().setColor(cat.num, item.key, hex(0x010305 * ++n));
        store().setColor(cat.num, item.key, hex(0x030201 * ++n), false, true);
        if (hasVariants(cat)) {
          store().setColor(cat.num, item.key, hex(0x020507 * ++n), true);
          store().setColor(cat.num, item.key, hex(0x070102 * ++n), true, true);
        }
      }
    }
    pinTypes.forEach((t, i) => {
      store().stepPin(t.id, (i % 5) - 2);
      if (i % 3 === 0) store().setPinsOn([t.id], !store().pinOf(t.id).on);
    });
    const exported = store().exportXml();
    const { standard, lowZoom, night, lowZoomNight, pins } = store();
    const before = { standard, lowZoom, night, lowZoomNight, pins };

    fresh();
    expect(store().importXml('style.xml', exported)).toEqual({ colors: COLOR_CONSTANTS, pins: PIN_CONSTANTS, missing: 0 });
    expect(store().standard).toEqual(before.standard);
    expect(store().lowZoom).toEqual(before.lowZoom);
    expect(store().night).toEqual(before.night);
    expect(store().lowZoomNight).toEqual(before.lowZoomNight);
    expect(store().pins).toEqual(before.pins);
    expect(store().dirty).toBe(false);
    expect(store().fileName).toBe('style.xml');
  });

  it('invalid XML throws and leaves the style untouched', () => {
    const before = store().exportXml();
    for (const bad of ['', 'not xml', '<a><b></a>', '<?xml version="1.0"?>']) {
      expect(() => store().importXml('bad.xml', bad), bad).toThrow(SyntaxError);
    }
    expect(store().exportXml()).toBe(before);
    expect(store().fileName).toBe(DEFAULT_FILE_NAME);
    expect(store().baseXml).toBeNull();
  });

  it('import reads #rgb / #aarrggbb, skips unknown names and bad values', () => {
    const n = store().importXml('x.render.xml', `
<renderingStyle name="x">
  <renderingConstant name="osmEditor.c2.water" value="#abc"/>
  <group><renderingConstant name="osmEditor.c2.pier" value="#80112233"/></group>
  <renderingConstant name="osmEditor.c2.water-label" value="red"/>
  <renderingConstant name="osmEditor.c99.nope" value="#000000"/>
  <renderingConstant name="osmEditor.c1.land.lowZoom" value="#000000"/>
  <renderingConstant name="osmEditor.pin.amenity=cafe" value="off,12,none"/>
  <renderingConstant name="osmEditor.pin.amenity=nope" value="on,12,14"/>
  <renderingConstant name="osmEditor.pin.amenity=bar" value="maybe"/>
  <renderingConstant name="notAnEditorColor" value="#000000"/>
</renderingStyle>`);
    expect(n).toEqual({ colors: 2, pins: 1, missing: COLOR_CONSTANTS - 2 });
    expect(store().colorOf(2, 'water')).toBe('#aabbcc');
    expect(store().colorOf(2, 'pier')).toBe('#112233');
    expect(store().colorOf(2, 'water-label')).toBe('#4d80b3');
    expect(store().colorOf(1, 'land')).toBe('#f2efe9');
    expect(store().pinOf('amenity=cafe')).toEqual({ on: false, pinZoom: 12, nameZoom: NO_NAME });
    expect(store().pinOf('amenity=bar')).toEqual(defaultPin('amenity=bar'));
  });

  it('a Flutter-era file (colours only) loads with the default pins', () => {
    store().stepPin('amenity=cafe', 3);
    store().importXml('old.render.xml', `<?xml version="1.0" encoding="UTF-8"?>
<renderingStyle name="Osm Editor" depends="default" version="1">
  <renderingConstant name="osmEditor.c2.water" value="#123456"/>
</renderingStyle>`);
    expect(store().colorOf(2, 'water')).toBe('#123456');
    expect(store().pinOf('amenity=cafe')).toEqual(defaultPin('amenity=cafe'));
    // and saving adds the pins to it
    expect(constantsIn(store().exportXml())).toHaveLength(ALL_COLOR_CONSTANTS + PIN_CONSTANTS);
  });

  it('saving writes edits back into the imported file and keeps the rest', () => {
    store().importXml('mine.render.xml', `<?xml version="1.0" encoding="UTF-8"?>
<renderingStyle name="mine" depends="default">
  <!-- keep me -->
  <renderingAttribute name="defaultColor"><case attrColorValue="#f1eae4"/></renderingAttribute>
  <renderingConstant name="osmEditor.c2.water" value="#ff101010"/>
  <renderingConstant name="osmEditor.pin.amenity=pub" value="on,13,15"/>
</renderingStyle>`);
    expect(store().colorOf(2, 'water')).toBe('#101010');
    store().setColor(2, 'water', '#445566');
    store().setColor(17, 'route', '#778899');
    store().stepPin('amenity=pub', 2);
    expect(store().dirty).toBe(true);

    const out = store().exportXml();
    expect(out.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const doc = new DOMParser().parseFromString(out, 'application/xml');
    expect(doc.documentElement.getAttribute('name')).toBe('mine');
    expect(out).toContain('<!-- keep me -->');
    expect(out).toContain('attrColorValue="#f1eae4"');
    // alpha prefix of the original value is preserved
    expect(out).toContain('name="osmEditor.c2.water" value="#ff445566"');
    expect(out).toContain('name="osmEditor.pin.amenity=pub" value="on,15,15"');
    // values missing from the file are appended
    expect(out).toContain('name="osmEditor.c17.route" value="#778899"');
    // land (day and night) is held by the style's own defaultColor, so it gets no constants
    expect(constantsIn(out)).toHaveLength(ALL_COLOR_CONSTANTS - 2 + PIN_CONSTANTS);

    // and the result imports back identically
    fresh();
    store().importXml('mine.render.xml', out);
    expect(store().colorOf(2, 'water')).toBe('#445566');
    expect(store().colorOf(17, 'route')).toBe('#778899');
    expect(store().pinOf('amenity=pub').pinZoom).toBe(15);
    expect(store().exportXml()).toBe(out);
  });

  it('a valid XML file without editor values imports zero', () => {
    expect(store().importXml('map.osm', '<osm version="0.6"><node id="1"/></osm>')).toMatchObject({ colors: 0, pins: 0 });
    expect(store().fileName).toBe('map.osm');
    const out = store().exportXml();
    expect(out).toContain('<node id="1"/>');
    expect(constantsIn(out)).toHaveLength(ALL_COLOR_CONSTANTS + PIN_CONSTANTS);
  });
});
