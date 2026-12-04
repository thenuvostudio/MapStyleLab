import { useId, type ReactNode, type Ref } from 'react';

import { EyeIcon, EyeOffIcon } from '../icons';

/** Full-bleed card: eyebrow, title, and scrolling content. */
export function CardFrame({
  tint,
  advanced,
  title,
  children,
  ref,
}: {
  tint: string;
  advanced: boolean;
  title: string;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  return (
    <article ref={ref} className="card" style={{ ['--tint' as string]: tint }} aria-label={title}>
      <div className={`card-scroll${advanced ? ' advanced' : ''}`}>
        <div className="eyebrow">{advanced ? 'Advanced settings' : 'Basic settings'}</div>
        <h2>{title}</h2>
        {children}
      </div>
    </article>
  );
}

export const GroupLabel = ({ children }: { children: ReactNode }) => <div className="group-label">{children}</div>;

/** On / off switch in the app's cream style. */
export function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`toggle${on ? ' on' : ''}`}
      onClick={() => onChange(!on)}
    />
  );
}

/** "− from z15 +" (or "Pin − 16 +"). − = earlier, + = later. */
export function ZoomStepper({
  label,
  value,
  enabled = true,
  narrow = false,
  name,
  onStep,
}: {
  label?: string;
  value: string;
  enabled?: boolean;
  narrow?: boolean;
  /** What the stepper changes, for screen readers (e.g. "Café pin zoom"). */
  name: string;
  onStep: (delta: -1 | 1) => void;
}) {
  return (
    <div className={`zstep${enabled ? '' : ' disabled'}${narrow ? ' narrow' : ''}`} role="group" aria-label={name}>
      {label && <em>{label}</em>}
      <button type="button" aria-label={`${name}: earlier`} disabled={!enabled} onClick={() => onStep(-1)}>
        −
      </button>
      <span>{value}</span>
      <button type="button" aria-label={`${name}: later`} disabled={!enabled} onClick={() => onStep(1)}>
        +
      </button>
    </div>
  );
}

/** Map pin in a colour. */
export const PinIcon = ({ color, size = 22 }: { color: string; size?: number }) => (
  <svg className="pin-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z" fill={color} stroke="#fff" strokeWidth="1.5" />
    <circle cx="12" cy="10" r="2.6" fill="#fff" />
  </svg>
);

/** Two-or-more option switch. */
export function Segment({
  options,
  selected,
  label,
  onSelect,
}: {
  options: readonly string[];
  selected: number;
  label: string;
  onSelect: (i: number) => void;
}) {
  return (
    <div className="segment" role="group" aria-label={label}>
      {options.map((o, i) => (
        <button key={o} type="button" aria-pressed={i === selected} className={i === selected ? 'on' : ''} onClick={() => onSelect(i)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/**
 * A group box whose body slides open and closed (with a fade) and whose
 * chevron turns.
 */
export function CollapsibleGroup({
  open,
  onToggle,
  title,
  count,
  extra,
  trailing,
  groupKey,
  focused = false,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  title: string;
  count: string;
  /** Between the count and [trailing] (colour dots). */
  extra?: ReactNode;
  /** After the count (the eye button). */
  trailing?: ReactNode;
  /** Names the group for {@link scrollToGroup}. */
  groupKey?: string;
  /** The group the ruler points at: its border glows. */
  focused?: boolean;
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <section className={`gbox${open ? ' open' : ''}${focused ? ' focused' : ''}`} aria-label={title} data-group={groupKey}>
      <div className="ghead">
        <button type="button" className="gtoggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="chev" aria-hidden="true">
            ▸
          </span>
          <span className="gname">{title}</span>
          <span className="gcount">{count}</span>
        </button>
        {extra}
        {trailing}
      </div>
      <div className="gbody" id={bodyId} inert={!open}>
        <div className="gin">{children}</div>
      </div>
    </section>
  );
}

/** Eye: something in the group is shown (click hides all); crossed-out eye: all hidden (click shows all). */
export function EyeButton({ visible, title, onClick }: { visible: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`eye${visible ? '' : ' off'}`}
      title={visible ? 'Hide all' : 'Show all'}
      aria-label={`${visible ? 'Hide' : 'Show'} all in ${title}`}
      onClick={onClick}
    >
      {visible ? <EyeIcon /> : <EyeOffIcon />}
    </button>
  );
}
