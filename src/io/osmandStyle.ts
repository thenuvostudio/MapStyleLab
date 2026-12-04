/**
 * Reads and writes the parts of a real OsmAnd rendering style that the
 * editor controls.
 *
 * - Colours live in named `<renderingAttribute>`s (the day value is the
 *   plain `<case attrColorValue="…"/>`) or `<renderingConstant>`s. A value
 *   can point to another one with `$name`.
 * - A pin is the icon rule of its `tag=value` in the `<point>` section
 *   (its `minzoom` is when the pin appears) plus the matching rule in the
 *   `<text>` section (when its name appears). `minzoom` of 23 or more
 *   means never shown; this file writes {@link HIDDEN_ZOOM}.
 */
import { NO_NAME, PIN_ZOOM_MAX, PIN_ZOOM_MIN } from '../data/pins';

/** `minzoom` written to hide a pin or a name. */
export const HIDDEN_ZOOM = 25;
/** A `minzoom` at or past this is treated as never shown. */
const HIDDEN_FROM = 23;

export interface PinSettings {
  readonly on: boolean;
  readonly pinZoom: number;
  readonly nameZoom: number;
}

interface ColorTarget {
  readonly el: Element;
  readonly attr: 'attrColorValue' | 'value';
}

interface Rule {
  readonly el: Element;
  /** Effective `minzoom` (own or inherited, `$name` resolved); 0 when unset. */
  readonly zoom: number;
  /** Applies in every app profile (no `baseAppMode`, no `tag2`). */
  readonly general: boolean;
}

const rgb = /^#([0-9a-fA-F]{3})$/;
const rrggbb = /^#([0-9a-fA-F]{6})$/;
const aarrggbb = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{6})$/;

/** `#rgb`, `#rrggbb` or `#aarrggbb` → lowercase `#rrggbb` (alpha dropped). */
function literalColor(raw: string): string | null {
  const v = raw.trim();
  const m3 = rgb.exec(v);
  if (m3) {
    const [r, g, b] = m3[1];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (rrggbb.test(v)) return v.toLowerCase();
  const m8 = aarrggbb.exec(v);
  return m8 ? `#${m8[2]}`.toLowerCase() : null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

export class OsmandStyle {
  private readonly attributes = new Map<string, Element>();
  private readonly constants = new Map<string, Element>();
  private readonly iconRules = new Map<string, Element[]>();
  private readonly nameRules = new Map<string, Element[]>();
  private readonly point: Element | null;
  private readonly text: Element | null;

  constructor(doc: Document) {
    for (const el of Array.from(doc.getElementsByTagName('renderingAttribute'))) {
      const name = el.getAttribute('name');
      if (name && !this.attributes.has(name)) this.attributes.set(name, el);
    }
    for (const el of Array.from(doc.getElementsByTagName('renderingConstant'))) {
      const name = el.getAttribute('name');
      if (name && !this.constants.has(name)) this.constants.set(name, el);
    }
    this.point = doc.getElementsByTagName('point')[0] ?? null;
    this.text = doc.getElementsByTagName('text')[0] ?? null;
    collectRules(this.point, this.iconRules);
    collectRules(this.text, this.nameRules);
  }

  // ---- colours ----

  /** Where the day colour of [name] is stored, if anywhere. */
  private target(name: string): ColorTarget | null {
    const attr = this.attributes.get(name);
    if (attr) {
      const cases = Array.from(attr.children).filter((c) => c.localName === 'case' && c.hasAttribute('attrColorValue'));
      const plain = cases.find((c) => c.attributes.length === 1);
      const day = plain ?? cases.filter((c) => c.getAttribute('nightMode') !== 'true').at(-1);
      return day ? { el: day, attr: 'attrColorValue' } : null;
    }
    const constant = this.constants.get(name);
    return constant?.hasAttribute('value') ? { el: constant, attr: 'value' } : null;
  }

  /** The day colour of [name] as `#rrggbb`, following `$name` links. */
  colorOf(name: string, depth = 0): string | null {
    const t = this.target(name);
    const raw = t?.el.getAttribute(t.attr)?.trim();
    if (raw == null || depth > 10) return null;
    return raw.startsWith('$') ? this.colorOf(raw.slice(1), depth + 1) : literalColor(raw);
  }

  /** The first of [names] that holds a colour. */
  readColor(names: readonly string[]): string | null {
    for (const n of names) {
      const c = this.colorOf(n);
      if (c != null) return c;
    }
    return null;
  }

  /**
   * Sets [hex] as the day colour of every one of [names] that holds a colour.
   * A value that already shows [hex] (e.g. through a `$name` link to one
   * just written) is left as it is; an alpha prefix is kept.
   */
  writeColor(names: readonly string[], hex: string): void {
    for (const n of names) {
      const current = this.colorOf(n);
      if (current == null || current === hex) continue;
      const t = this.target(n);
      if (!t) continue;
      const alpha = aarrggbb.exec(t.el.getAttribute(t.attr)?.trim() ?? '')?.[1];
      t.el.setAttribute(t.attr, alpha ? `#${alpha}${hex.slice(1)}` : hex);
    }
  }

  // ---- pins ----

  private number(raw: string | null, depth = 0): number | null {
    if (raw == null || depth > 10) return null;
    const v = raw.trim();
    if (v.startsWith('$')) return this.number(this.constants.get(v.slice(1))?.getAttribute('value') ?? null, depth + 1);
    const n = Number(v);
    return v !== '' && Number.isFinite(n) ? n : null;
  }

  private rules(map: Map<string, Element[]>, section: Element | null, id: string, icons: boolean): Rule[] {
    const out: Rule[] = [];
    for (const el of map.get(id) ?? []) {
      if (icons) {
        const icon = inherited(el, section, 'icon') ?? el.querySelector('[icon]')?.getAttribute('icon');
        if (icon == null || icon === 'no_icon') continue;
      }
      const general = !el.hasAttribute('tag2') && inherited(el, section, 'baseAppMode') == null;
      out.push({ el, zoom: this.number(inherited(el, section, 'minzoom')) ?? 0, general });
    }
    return out;
  }

  private iconRulesOf = (id: string) => this.rules(this.iconRules, this.point, id, true);
  private nameRulesOf = (id: string) => this.rules(this.nameRules, this.text, id, false);

  /**
   * Reads pin type [id]. A pin hidden in the file keeps the zooms of
   * [hidden] (the editor's remembered settings, or the defaults). Null when
   * the file has no icon rule for it.
   */
  readPin(id: string, hidden: PinSettings): PinSettings | null {
    const icons = this.iconRulesOf(id);
    if (icons.length === 0) return null;
    const iconZoom = (icons.find((r) => r.general) ?? icons[0]).zoom;
    if (iconZoom >= HIDDEN_FROM) return { on: false, pinZoom: hidden.pinZoom, nameZoom: hidden.nameZoom };
    const pinZoom = clamp(iconZoom, PIN_ZOOM_MIN, PIN_ZOOM_MAX);
    const names = this.nameRulesOf(id);
    const nameRule = names.find((r) => r.general) ?? names[0];
    const nameZoom =
      nameRule == null || nameRule.zoom >= HIDDEN_FROM ? NO_NAME : clamp(nameRule.zoom, pinZoom, PIN_ZOOM_MAX);
    return { on: true, pinZoom, nameZoom };
  }

  /**
   * Writes the changes from [before] (what was read from this file) to
   * [after] into the rules of pin type [id]. Only the rules that shared the
   * main rule's zoom follow it; rules set apart on purpose (a different zoom
   * for one profile) are left alone. A hidden pin also hides its name.
   */
  writePin(id: string, before: PinSettings, after: PinSettings): void {
    const iconZoom = (s: PinSettings) => (s.on ? s.pinZoom : HIDDEN_ZOOM);
    const nameZoom = (s: PinSettings) => (s.on && s.nameZoom !== NO_NAME ? s.nameZoom : HIDDEN_ZOOM);
    if (iconZoom(before) !== iconZoom(after)) setZoom(this.iconRulesOf(id), iconZoom(after));
    if (nameZoom(before) !== nameZoom(after)) setZoom(this.nameRulesOf(id), nameZoom(after));
  }
}

function setZoom(rules: readonly Rule[], zoom: number): void {
  const main = rules.find((r) => r.general) ?? rules[0];
  if (!main) return;
  for (const r of rules) {
    if (r.zoom === main.zoom) r.el.setAttribute('minzoom', String(zoom));
  }
}

/** Every element under [section] with `tag` + `value`, keyed `tag=value`. */
function collectRules(section: Element | null, into: Map<string, Element[]>): void {
  if (!section) return;
  for (const el of Array.from(section.querySelectorAll('[tag][value]'))) {
    const id = `${el.getAttribute('tag')}=${el.getAttribute('value')}`;
    const list = into.get(id) ?? [];
    list.push(el);
    into.set(id, list);
  }
}

/** [attr] on [el] or its nearest ancestor below [section]. */
function inherited(el: Element, section: Element | null, attr: string): string | null {
  for (let e: Element | null = el; e && e !== section; e = e.parentElement) {
    const v = e.getAttribute(attr);
    if (v != null) return v;
  }
  return null;
}
