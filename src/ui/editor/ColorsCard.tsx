import { useRef, useState } from 'react';

import { categories, colorCountOf, hasVariants, itemsOf } from '../../data/categories';
import { basicColorGroups, CARD_TINTS } from './cardData';
import { useStyleStore } from '../../state/styleStore';
import { ColorRow } from './ColorRow';
import { CardFrame, CollapsibleGroup, GroupLabel, Segment } from './controls';
import { useRulerFocus, type RowFocus } from './scrollToGroup';

/**
 * The Colors card; [advanced] shows all the style's colours. [focus] is the
 * category number the ruler points at (advanced only): it opens, and the
 * others close. [highlight] is a colour picked from the map (`c8.motorway`,
 * in the [focus] category): the card glides on to its row and flashes it.
 */
export function ColorsCard({ advanced, focus, highlight }: { advanced: boolean; focus?: number; highlight?: RowFocus }) {
  return advanced ? <AdvancedColors focus={focus} highlight={highlight} /> : <BasicColors />;
}

/** Day / Night: which colours the card edits and the map shows. */
function DayNightSwitch() {
  const night = useStyleStore((s) => s.nightMode);
  return (
    <div className="day-night">
      <Segment
        label="Day or night colours"
        options={['Day', 'Night']}
        selected={night ? 1 : 0}
        onSelect={(i) => useStyleStore.getState().setNightMode(i === 1)}
      />
    </div>
  );
}

function BasicColors() {
  return (
    <CardFrame tint={CARD_TINTS[1]} advanced={false} title="Colors">
      <DayNightSwitch />
      {basicColorGroups.map(([title, items]) => (
        <div key={title}>
          <GroupLabel>{title}</GroupLabel>
          {items.map(([num, key, label]) => (
            <ColorRow key={`${num}.${key}`} num={num} colorKey={key} label={label} />
          ))}
        </div>
      ))}
    </CardFrame>
  );
}

function SwatchDots({ num }: { num: number }) {
  const cat = categories.find((c) => c.num === num)!;
  const colors = useStyleStore((s) => itemsOf(cat).slice(0, 6).map((it) => s.shownColor(num, it.key)).join(' '));
  return (
    <span className="gdots" aria-hidden="true">
      {colors.split(' ').map((c, i) => (
        <i key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

function VariantSwitch({ num, modes }: { num: number; modes: readonly string[] }) {
  const variant = useStyleStore((s) => s.variantOf(num));
  return (
    <div className="variant">
      <Segment
        label="Colours for"
        options={modes}
        selected={variant}
        onSelect={(i) => useStyleStore.getState().setVariant(num, i)}
      />
    </div>
  );
}

function AdvancedColors({ focus, highlight }: { focus?: number; highlight?: RowFocus }) {
  const card = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set(focus === undefined ? [1] : [focus]));
  // the ruler moved to another category: clear the search, glide to it, then
  // open it and close the rest
  const [focused, setFocused] = useState(focus);
  const [highlighted, setHighlighted] = useState(highlight?.at);
  if (focus !== focused || (highlight !== undefined && highlight.at !== highlighted)) {
    setFocused(focus);
    setHighlighted(highlight?.at);
    if (focus !== undefined) setQuery('');
  }
  useRulerFocus(focus, card, (f) => setOpen(new Set([f])), highlight);
  const q = query.trim().toLowerCase();

  const sections = categories.flatMap((cat) => {
    const catMatch = q === '' || cat.title.toLowerCase().includes(q);
    const groups = cat.groups
      .map((g) => ({ title: g.title, items: g.items.filter((it) => catMatch || it.label.toLowerCase().includes(q)) }))
      .filter((g) => g.items.length > 0);
    if (groups.length === 0) return [];
    return [
      <CollapsibleGroup
        key={cat.num}
        groupKey={String(cat.num)}
        open={q !== '' || open.has(cat.num)}
        focused={cat.num === focus}
        onToggle={() =>
          setOpen((o) => {
            const next = new Set(o);
            if (!next.delete(cat.num)) next.add(cat.num);
            return next;
          })
        }
        title={cat.title}
        count={`${colorCountOf(cat)} colours`}
        extra={<SwatchDots num={cat.num} />}
      >
        {hasVariants(cat) && <VariantSwitch num={cat.num} modes={cat.modes!} />}
        {groups.map((g) => (
          <div key={g.title}>
            {cat.groups.length > 1 && <GroupLabel>{g.title}</GroupLabel>}
            {g.items.map((it) => (
              <ColorRow key={it.key} num={cat.num} colorKey={it.key} label={it.label} />
            ))}
          </div>
        ))}
      </CollapsibleGroup>,
    ];
  });

  return (
    <CardFrame ref={card} tint={CARD_TINTS[1]} advanced title="Colors">
      <DayNightSwitch />
      <input
        type="search"
        className="search"
        placeholder="Search colours (e.g. motorway, park, label)"
        aria-label="Search colours"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {sections.length === 0 && <p className="nothing">Nothing matches.</p>}
      {sections}
    </CardFrame>
  );
}
