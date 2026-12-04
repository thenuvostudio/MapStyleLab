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
  /** `attrColorValue` / `value`, or a rule's colour attribute (`color`, `textColor`, …). */
  readonly attr: string;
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

/** `<apply_if nightMode="true" …>` (or `<apply>`). */
const isNightApply = (el: Element): boolean =>
  (el.localName === 'apply_if' || el.localName === 'apply') && el.getAttribute('nightMode') === 'true';

/** Sets [hex] at [t], keeping an alpha prefix. */
function setColor(t: ColorTarget, hex: string): void {
  const alpha = aarrggbb.exec(t.el.getAttribute(t.attr)?.trim() ?? '')?.[1];
  t.el.setAttribute(t.attr, alpha ? `#${alpha}${hex.slice(1)}` : hex);
}

/** A colour named for night mode (`openNatureColorNight`, `x_night`). */
const NIGHT_NAMED = /night/i;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

export class OsmandStyle {
  private readonly attributes = new Map<string, Element>();
  private readonly constants = new Map<string, Element>();
  private readonly iconRules = new Map<string, Element[]>();
  private readonly nameRules = new Map<string, Element[]>();
  private readonly point: Element | null;
  private readonly text: Element | null;

  private readonly doc: Document;

  constructor(doc: Document) {
    this.doc = doc;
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
    if (raw == null || raw === '$null' || depth > 10) return null;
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

  // ---- night colours ----

  /**
   * Where the night colour of [name] is stored, in this order:
   * 1. its own `<case nightMode="true" attrColorValue>`;
   * 2. an `<apply_if nightMode="true" attrColorValue>` inside its day case;
   * 3. a companion named for night (`xColorNight`, `xDay` → `xNight`, `x_day` → `x_night`);
   * 4. an `apply_if nightMode="true"` next to a map rule that uses `$name`
   *    (e.g. grass, heath and grassland share `$openNatureColorNight`),
   *    which is [shared] when other colours in that rule group use it too.
   */
  private nightTarget(name: string): (ColorTarget & { shared: boolean }) | null {
    const attr = this.attributes.get(name);
    if (attr) {
      const night = Array.from(attr.children).filter(
        (c) => c.localName === 'case' && c.getAttribute('nightMode') === 'true' && c.hasAttribute('attrColorValue'),
      );
      const own = night.find((c) => c.attributes.length === 2) ?? night[0];
      if (own) return { el: own, attr: 'attrColorValue', shared: false };
      const day = this.target(name)?.el;
      const inner = day && Array.from(day.children).find((c) => isNightApply(c) && c.hasAttribute('attrColorValue'));
      if (inner) return { el: inner, attr: 'attrColorValue', shared: false };
    }
    const companions = [`${name}Night`, `${name}_night`, name.replace(/Day$/, 'Night'), name.replace(/_day$/, '_night')];
    for (const c of companions) {
      if (c === name) continue;
      const t = this.target(c);
      if (t) return { ...t, shared: false };
    }
    return this.ruleNightTarget(name);
  }

  private ruleUses: Map<string, { el: Element; attr: string }> | null = null;

  /** Case 4 of {@link nightTarget}. */
  private ruleNightTarget(name: string): (ColorTarget & { shared: boolean }) | null {
    if (!this.ruleUses) {
      // first rule element using each `$name` as a colour, outside the colour definitions
      this.ruleUses = new Map();
      for (const el of Array.from(this.doc.getElementsByTagName('*'))) {
        if (el.closest('renderingAttribute, renderingConstant')) continue;
        for (const a of Array.from(el.attributes)) {
          if (/color/i.test(a.name) && a.value.startsWith('$') && !this.ruleUses.has(a.value.slice(1))) {
            this.ruleUses.set(a.value.slice(1), { el, attr: a.name });
          }
        }
      }
    }
    const use = this.ruleUses.get(name);
    if (!use || NIGHT_NAMED.test(name)) return null;
    for (let p: Element | null = use.el; p && p !== this.doc.documentElement; p = p.parentElement) {
      const apply = Array.from(p.children).find((c) => isNightApply(c) && c.hasAttribute(use.attr));
      if (!apply || apply === use.el) continue;
      const others = Array.from(p.querySelectorAll(`[${use.attr}]`)).filter(
        (e) => e !== apply && e.getAttribute(use.attr) !== `$${name}`,
      );
      return { el: apply, attr: use.attr, shared: others.length > 0 };
    }
    return null;
  }

  /** The night colour [t] holds; a `$name` link is that colour as it looks at night. */
  private nightValueAt(t: ColorTarget, depth: number): string | null {
    const raw = t.el.getAttribute(t.attr)?.trim();
    if (raw == null || raw === '$null' || depth > 10) return null;
    if (!raw.startsWith('$')) return literalColor(raw);
    const linked = raw.slice(1);
    return this.nightOf(linked, depth + 1)?.color ?? this.colorOf(linked);
  }

  /**
   * The night colour of [name], and whether it is shared with other colours
   * (a night colour several use, like `openNatureColorNight`). A colour with
   * no night value of its own whose day value links to another colour
   * (`$motorwayRoadColor`) is that colour at night. Null when the style
   * has no night colour for it (OsmAnd then uses the day colour).
   */
  nightOf(name: string, depth = 0): { color: string; shared: boolean } | null {
    if (depth > 10) return null;
    const t = this.nightTarget(name);
    if (t) {
      const color = this.nightValueAt(t, depth);
      const raw = t.el.getAttribute(t.attr)?.trim() ?? '';
      return color ? { color, shared: t.shared || (raw.startsWith('$') && NIGHT_NAMED.test(raw)) } : null;
    }
    const day = this.target(name);
    const raw = day?.el.getAttribute(day.attr)?.trim() ?? '';
    if (!raw.startsWith('$') || raw === '$null') return null;
    const linked = this.nightOf(raw.slice(1), depth + 1);
    return linked ? { color: linked.color, shared: false } : null;
  }

  /** The night colour of the first of [names] that has one. */
  readNight(names: readonly string[]): { color: string; shared: boolean } | null {
    for (const n of names) {
      const v = this.nightOf(n);
      if (v) return v;
    }
    return null;
  }

  /** True when a night colour of one of [names] can be read or added. */
  canHoldNight(names: readonly string[]): boolean {
    return names.some((n) => this.nightOf(n) != null || (this.attributes.has(n) && this.colorOf(n) != null));
  }

  /**
   * Sets [hex] as the night colour of [names]:
   * - a value linking to a colour named for night (shared) is changed where
   *   that colour is defined, so everything sharing it follows;
   * - a value linking to another colour (`$woodColor`) is replaced, so that
   *   colour is left alone;
   * - a colour definition without a night value of its own gets a
   *   `<case nightMode="true">` before its first case.
   */
  writeNight(names: readonly string[], hex: string): void {
    for (const n of names) {
      if (this.nightOf(n)?.color === hex) continue;
      const t = this.nightTarget(n);
      if (t) {
        const raw = t.el.getAttribute(t.attr)?.trim() ?? '';
        const shared = raw.startsWith('$') && NIGHT_NAMED.test(raw) ? this.target(raw.slice(1)) : null;
        setColor(shared ?? t, hex);
        continue;
      }
      const attr = this.attributes.get(n);
      if (!attr || this.colorOf(n) == null) continue;
      const night = this.doc.createElementNS(attr.namespaceURI, 'case');
      night.setAttribute('nightMode', 'true');
      night.setAttribute('attrColorValue', hex);
      const first = Array.from(attr.children).find((c) => c.localName === 'case')!;
      const ws = first.previousSibling?.nodeType === 3 ? (first.previousSibling.nodeValue ?? '') : '';
      const indent = ws.slice(ws.lastIndexOf('\n'));
      attr.insertBefore(night, first);
      if (indent.startsWith('\n')) attr.insertBefore(this.doc.createTextNode(indent), first);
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
