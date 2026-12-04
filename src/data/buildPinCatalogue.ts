/**
 * Builds the pin catalogue (every POI type with its own icon) from an OsmAnd
 * rendering style, normally OsmAnd's default.render.xml. Run by
 * scripts/gen-pin-catalogue.mjs, which writes pinCatalogue.generated.ts.
 *
 * - A type is a `tag=value` with an icon rule in the `<point>` section.
 * - Its section is the comment heading above that rule (`<!-- Shops -->`),
 *   taken from the rule for every profile when there is one.
 * - Its default zooms are what the style itself sets.
 */
import { OsmandStyle } from '../io/osmandStyle';
import { NO_NAME } from './pins';

export interface CatalogueEntry {
  readonly id: string;
  readonly label: string;
  readonly section: string;
  readonly on: boolean;
  readonly pinZoom: number;
  readonly nameZoom: number;
}

/** Comment headings that are not POI groups; their types are skipped. */
const SKIPPED_SECTIONS = new Set([
  'for new OpenGL engine',
  'Location dots',
  'All unsupported values',
  'OSM Live will break if delete',
  'Icons for subwayMode (colored rings)',
]);

/** OsmAnd-internal or non-POI keys. */
const skippedKey = (key: string): boolean => key.startsWith('osmand') || key === 'place' || key === 'hazard';

/** Zooms of a type the style hides, for when it is turned on. */
const HIDDEN_DEFAULT = { on: false, pinZoom: 17, nameZoom: NO_NAME } as const;

/** `fast_food` → `Fast food`. */
export const labelOf = (value: string): string => {
  const words = value.replace(/[_:]/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A short comment on its own (a heading), not commented-out rules. */
function heading(text: string): string | null {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 0 && t.length <= 45 && !/[<=>"]/.test(t) ? t : null;
}

function hasAncestorAttr(el: Element, stop: Element, attr: string): boolean {
  for (let e: Element | null = el; e && e !== stop; e = e.parentElement) if (e.hasAttribute(attr)) return true;
  return false;
}

function iconOf(el: Element, stop: Element): string | null {
  for (let e: Element | null = el; e && e !== stop; e = e.parentElement) {
    const v = e.getAttribute('icon');
    if (v != null) return v;
  }
  return el.querySelector('[icon]')?.getAttribute('icon') ?? null;
}

export function readPinCatalogue(doc: Document): CatalogueEntry[] {
  const point = doc.getElementsByTagName('point')[0];
  if (!point) return [];
  // first section of each type: from a rule for every profile if any, else from any rule
  const general = new Map<string, string>();
  const any = new Map<string, string>();
  /** Where each section first has a rule for every profile, to order the sections as in the file. */
  const firstGeneral = new Map<string, number>();
  let index = 0;
  let section = '';
  const walker = doc.createTreeWalker(point, 0x1 | 0x80); // elements + comments
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 8) {
      // a heading starts its own line; a comment after a rule is a note
      const before = n.previousSibling;
      const ownLine = before == null || (before.nodeType === 3 && (before.nodeValue ?? '').includes('\n'));
      if (ownLine) section = heading(n.nodeValue ?? '') ?? section;
      continue;
    }
    const el = n as Element;
    const key = el.getAttribute('tag');
    const value = el.getAttribute('value');
    if (!key || !value || skippedKey(key) || SKIPPED_SECTIONS.has(section)) continue;
    const icon = iconOf(el, point);
    if (icon == null || icon === 'no_icon') continue;
    const id = `${key}=${value}`;
    if (!any.has(id)) any.set(id, section);
    index++;
    if (!general.has(id) && !el.hasAttribute('tag2') && !hasAncestorAttr(el, point, 'baseAppMode')) {
      general.set(id, section);
      if (!firstGeneral.has(section)) firstGeneral.set(section, index);
    }
  }

  const style = new OsmandStyle(doc);
  let entries: CatalogueEntry[] = [];
  for (const [id, anySection] of any) {
    const s = style.readPin(id, HIDDEN_DEFAULT) ?? HIDDEN_DEFAULT;
    const value = id.slice(id.indexOf('=') + 1);
    entries.push({ id, label: labelOf(value), section: general.get(id) ?? anySection, ...s });
  }
  // sections in file order (those with only profile rules last), types in file order within them
  const order = (sec: string) => firstGeneral.get(sec) ?? Number.MAX_SAFE_INTEGER;
  entries = entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => order(a.e.section) - order(b.e.section) || a.i - b.i)
    .map(({ e }) => e);
  // the same label twice in one section (shop=locksmith, craft=locksmith): add the key
  const seen = new Map<string, number>();
  for (const e of entries) seen.set(`${e.section}|${e.label}`, (seen.get(`${e.section}|${e.label}`) ?? 0) + 1);
  return entries.map((e) =>
    (seen.get(`${e.section}|${e.label}`) ?? 0) > 1 ? { ...e, label: `${e.label} (${e.id.slice(0, e.id.indexOf('='))})` } : e,
  );
}

/** The TypeScript source of pinCatalogue.generated.ts. */
export function catalogueSource(entries: readonly CatalogueEntry[], source: string): string {
  const sections = [...new Set(entries.map((e) => e.section))];
  const q = (s: string) => JSON.stringify(s);
  const rows = entries.map(
    (e) => `  [${q(e.id)}, ${q(e.label)}, ${sections.indexOf(e.section)}, ${e.on ? 1 : 0}, ${e.pinZoom}, ${e.nameZoom}],`,
  );
  return [
    `// Generated by scripts/gen-pin-catalogue.mjs from ${source}. Do not edit by hand.`,
    '',
    '/** Section headings of the style, in file order. */',
    `export const catalogueSections: readonly string[] = ${JSON.stringify(sections)};`,
    '',
    '/** [id, label, section index, on (1/0), pin zoom, name zoom (23 = none)] */',
    'export const catalogueRows: readonly (readonly [string, string, number, 0 | 1, number, number])[] = [',
    ...rows,
    '];',
    '',
  ].join('\n');
}
