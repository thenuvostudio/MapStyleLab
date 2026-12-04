/**
 * Import / export of the style as XML (ported from lib/io/style_xml.dart,
 * plus pins).
 *
 * The file is an OsmAnd-style rendering file (`<renderingStyle>`). Every
 * editor value is a `<renderingConstant>`:
 *
 * - colour: `osmEditor.c<category>.<key>[.lowZoom][.night]` = `#rrggbb`
 * - pin:    `osmEditor.pin.<tag>` = `on|off,<pinZoom>,<nameZoom|none>`
 *
 * A real OsmAnd style (e.g. Minimalist.render.xml) is read and written
 * through its own colour attributes and POI rules instead (see
 * osmandStyle.ts and osmandMapping.ts); those win over the constants above,
 * which then only remember what OsmAnd can't hold (e.g. the zooms of a
 * hidden pin, or colours the style doesn't have). Night colours are read
 * from the style's night values; a colour with none uses its day colour at
 * night, as OsmAnd does.
 *
 * Anything else in an imported file is kept untouched when saving. Files
 * from the Flutter version (colours only) still load; their pins keep the
 * defaults.
 */
import { categories, hasVariants, itemsOf, parseHex } from '../data/categories';
import { NO_NAME, PIN_ZOOM_MAX, PIN_ZOOM_MIN, pinTypes } from '../data/pins';
import { osmandColorNames, osmandLowZoomNames } from './osmandMapping';
import { OsmandStyle } from './osmandStyle';

export const DEFAULT_FILE_NAME = 'mapstylelab.render.xml';

const PREFIX = 'osmEditor.';
const LOW_SUFFIX = '.lowZoom';
const NIGHT_SUFFIX = '.night';
const PIN_PREFIX = `${PREFIX}pin.`;

/** Store id of a colour: `c8.motorway`. */
export const colorId = (num: number, key: string): string => `c${num}.${key}`;

export const constantName = (num: number, key: string, lowZoom = false, night = false): string =>
  `${PREFIX}${colorId(num, key)}${lowZoom ? LOW_SUFFIX : ''}${night ? NIGHT_SUFFIX : ''}`;

export const pinConstantName = (id: string): string => `${PIN_PREFIX}${id}`;

/** Live settings of one pin type. */
export interface PinState {
  readonly on: boolean;
  readonly pinZoom: number;
  /** {@link NO_NAME} when the name is never shown. */
  readonly nameZoom: number;
}

export interface ParsedStyle {
  /** Keyed by colour id (`c8.motorway`), lowercase `#rrggbb`. */
  readonly standard: Record<string, string>;
  readonly lowZoom: Record<string, string>;
  /** Night values of [standard] and [lowZoom]. */
  readonly night: Record<string, string>;
  readonly lowZoomNight: Record<string, string>;
  /** Colour ids whose night value the style shares with other colours. */
  readonly nightShared: string[];
  /** Keyed by pin type id (`amenity=cafe`). */
  readonly pins: Record<string, PinState>;
  /** Colour values (standard + low zoom) the file has no value for. */
  readonly missing: number;
}

/** What {@link writeStyle} needs to know about the current style. */
export interface StyleValues {
  colorOf(num: number, key: string, lowZoom?: boolean, night?: boolean): string;
  pinOf(id: string): PinState;
}

const rgb = /^#([0-9a-fA-F]{3})$/;
const rrggbb = /^#([0-9a-fA-F]{6})$/;
const aarrggbb = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{6})$/;

/** Accepts `#rgb`, `#rrggbb` and `#aarrggbb` (alpha is ignored). */
export function parseColorValue(raw: string | null): string | null {
  if (raw == null) return null;
  const v = raw.trim();
  const m3 = rgb.exec(v);
  if (m3) {
    const s = m3[1];
    return parseHex(`#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`);
  }
  if (rrggbb.test(v)) return parseHex(v);
  const m8 = aarrggbb.exec(v);
  if (m8) return parseHex(`#${m8[2]}`);
  return null;
}

const zoomValue = /^\d{1,2}$/;

/** Reads `on|off,<pinZoom>,<nameZoom|none>`. Returns null when invalid. */
export function parsePinValue(raw: string | null): PinState | null {
  if (raw == null) return null;
  const parts = raw.split(',').map((p) => p.trim().toLowerCase());
  if (parts.length !== 3) return null;
  const [onText, pinText, nameText] = parts;
  if (onText !== 'on' && onText !== 'off') return null;
  if (!zoomValue.test(pinText)) return null;
  const pinZoom = Number(pinText);
  if (pinZoom < PIN_ZOOM_MIN || pinZoom > PIN_ZOOM_MAX) return null;
  let nameZoom: number;
  if (nameText === 'none') {
    nameZoom = NO_NAME;
  } else {
    if (!zoomValue.test(nameText)) return null;
    // a name can't appear before its pin, nor past the last level
    nameZoom = Math.min(Math.max(Number(nameText), pinZoom), PIN_ZOOM_MAX);
  }
  return { on: onText === 'on', pinZoom, nameZoom };
}

export const formatPinValue = (s: PinState): string =>
  `${s.on ? 'on' : 'off'},${s.pinZoom},${s.nameZoom === NO_NAME ? 'none' : s.nameZoom}`;

/** Valid colour ids → whether they have a low zoom variant. */
const knownColorIds = new Map<string, boolean>(
  categories.flatMap((cat) => itemsOf(cat).map((item) => [colorId(cat.num, item.key), hasVariants(cat)] as const)),
);
const knownPinIds = new Set(pinTypes.map((t) => t.id));

function parseDocument(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0 || doc.documentElement == null) {
    throw new SyntaxError('Not valid XML');
  }
  return doc;
}

/**
 * Reads the editor colours and pins out of [text].
 *
 * Throws a SyntaxError when [text] is not well-formed XML.
 */
export function parseStyle(text: string): ParsedStyle {
  const doc = parseDocument(text);
  const standard: Record<string, string> = {};
  const lowZoom: Record<string, string> = {};
  const night: Record<string, string> = {};
  const lowZoomNight: Record<string, string> = {};
  const nightShared: string[] = [];
  const pins: Record<string, PinState> = {};
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const name = el.getAttribute('name');
    if (name == null || !name.startsWith(PREFIX)) continue;
    const value = el.getAttribute('value');
    if (name.startsWith(PIN_PREFIX)) {
      const id = name.slice(PIN_PREFIX.length);
      const pin = parsePinValue(value);
      if (knownPinIds.has(id) && pin != null) pins[id] = pin;
      continue;
    }
    const color = parseColorValue(value);
    if (color == null) continue;
    let key = name.slice(PREFIX.length);
    const isNight = key.endsWith(NIGHT_SUFFIX);
    if (isNight) key = key.slice(0, -NIGHT_SUFFIX.length);
    const low = key.endsWith(LOW_SUFFIX);
    if (low) key = key.slice(0, -LOW_SUFFIX.length);
    const variants = knownColorIds.get(key);
    if (variants === undefined) continue;
    if (low && !variants) continue;
    (isNight ? (low ? lowZoomNight : night) : low ? lowZoom : standard)[key] = color;
  }

  // a real OsmAnd style: its own colours and POI rules win
  const osm = new OsmandStyle(doc);
  let missing = 0;
  for (const cat of categories) {
    for (const item of itemsOf(cat)) {
      const id = colorId(cat.num, item.key);
      const names = osmandColorNames[id] ?? [];
      const std = osm.readColor(names);
      if (std != null) standard[id] = std;
      else if (!(id in standard)) missing++;
      // night: the style's night value, else its day colour (what OsmAnd shows)
      const n = osm.readNight(names);
      if (n) night[id] = n.color;
      else if (std != null) night[id] = std;
      if (n?.shared) nightShared.push(id);
      if (!hasVariants(cat)) continue;
      const lowNames = osmandLowZoomNames[id] ?? [];
      const low = osm.readColor(lowNames);
      if (low != null) lowZoom[id] = low;
      else if (!(id in lowZoom)) missing++;
      const ln = osm.readNight(lowNames);
      if (ln) lowZoomNight[id] = ln.color;
      else if (low != null) lowZoomNight[id] = low;
    }
  }
  for (const t of pinTypes) {
    const pin = osm.readPin(t.id, pins[t.id] ?? t);
    if (pin != null) pins[t.id] = pin;
  }
  return { standard, lowZoom, night, lowZoomNight, nightShared, pins, missing };
}

/** Every constant the editor writes, in file order. */
function* constants(values: StyleValues): Generator<{ name: string; value: string; comment?: string }> {
  for (const cat of categories) {
    let first = true;
    for (const item of itemsOf(cat)) {
      const comment = first ? `${String(cat.num).padStart(2, '0')} ${cat.title}` : undefined;
      first = false;
      yield { name: constantName(cat.num, item.key), value: values.colorOf(cat.num, item.key), comment };
      yield { name: constantName(cat.num, item.key, false, true), value: values.colorOf(cat.num, item.key, false, true) };
      if (hasVariants(cat)) {
        yield { name: constantName(cat.num, item.key, true), value: values.colorOf(cat.num, item.key, true) };
        yield {
          name: constantName(cat.num, item.key, true, true),
          value: values.colorOf(cat.num, item.key, true, true),
        };
      }
    }
  }
  let first = true;
  for (const t of pinTypes) {
    yield { name: pinConstantName(t.id), value: formatPinValue(values.pinOf(t.id)), comment: first ? 'Pins' : undefined };
    first = false;
  }
}

const escapeAttr = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Writes the style. With [baseXml] (a previously imported file) the values
 * are written back into that document and the rest is preserved; otherwise
 * a new document is created.
 */
export function writeStyle(values: StyleValues, baseXml?: string | null): string {
  if (baseXml != null) {
    try {
      return writeInto(baseXml, values);
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      // fall through to a fresh document
    }
  }
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<renderingStyle name="MapStyleLab" depends="default" version="1">',
  ];
  for (const c of constants(values)) {
    if (c.comment) lines.push(`  <!-- ${c.comment} -->`);
    lines.push(`  <renderingConstant name="${escapeAttr(c.name)}" value="${c.value}"/>`);
  }
  lines.push('</renderingStyle>', '');
  return lines.join('\n');
}

const xmlDeclaration = /^\s*(<\?xml[^?]*\?>)/;

function writeInto(baseXml: string, values: StyleValues): string {
  const doc = parseDocument(baseXml);
  const existing = new Map<string, Element[]>();
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const name = el.getAttribute('name');
    if (name != null && name.startsWith(PREFIX)) {
      const list = existing.get(name) ?? [];
      list.push(el);
      existing.set(name, list);
    }
  }
  // edits go into the style's own colours and POI rules; a constant is only
  // added for what the style has no place for
  const imported = parseStyle(baseXml);
  const osm = new OsmandStyle(doc);
  const linked = new Set<string>();
  const writeColor = (names: readonly string[] | undefined, constant: string, value: string, before?: string) => {
    if (!names || osm.readColor(names) == null) return;
    linked.add(constant);
    if (value !== before) osm.writeColor(names, value);
  };
  const writeNight = (names: readonly string[] | undefined, constant: string, value: string, before?: string) => {
    if (!names || !osm.canHoldNight(names)) return;
    linked.add(constant);
    if (value !== before) osm.writeNight(names, value);
  };
  for (const cat of categories) {
    for (const item of itemsOf(cat)) {
      const id = colorId(cat.num, item.key);
      const { num, key } = { num: cat.num, key: item.key };
      writeColor(osmandColorNames[id], constantName(num, key), values.colorOf(num, key), imported.standard[id]);
      writeNight(osmandColorNames[id], constantName(num, key, false, true), values.colorOf(num, key, false, true), imported.night[id]);
      if (hasVariants(cat)) {
        writeColor(osmandLowZoomNames[id], constantName(num, key, true), values.colorOf(num, key, true), imported.lowZoom[id]);
        writeNight(
          osmandLowZoomNames[id],
          constantName(num, key, true, true),
          values.colorOf(num, key, true, true),
          imported.lowZoomNight[id],
        );
      }
    }
  }
  for (const t of pinTypes) {
    const before = imported.pins[t.id];
    if (before) osm.writePin(t.id, before, values.pinOf(t.id));
    // the style's own rules hold a shown pin; a constant only remembers the zooms of a hidden one
    if (osm.readPin(t.id, values.pinOf(t.id)) != null && values.pinOf(t.id).on) linked.add(pinConstantName(t.id));
  }

  const root = doc.documentElement;
  for (const { name, value } of constants(values)) {
    const found = existing.get(name);
    if (!found && linked.has(name)) continue;
    if (found) {
      for (const el of found) {
        // keep an alpha prefix (#aarrggbb) if the file used one
        const m8 = value.startsWith('#') ? aarrggbb.exec(el.getAttribute('value')?.trim() ?? '') : null;
        el.setAttribute('value', m8 ? `#${m8[1]}${value.slice(1)}` : value);
      }
    } else {
      const el = doc.createElementNS(root.namespaceURI, 'renderingConstant');
      el.setAttribute('name', name);
      el.setAttribute('value', value);
      root.append(doc.createTextNode('  '), el, doc.createTextNode('\n'));
    }
  }
  const body = new XMLSerializer().serializeToString(doc);
  const decl = xmlDeclaration.exec(baseXml)?.[1];
  return decl && !body.startsWith('<?xml') ? `${decl}\n${body}` : body;
}
