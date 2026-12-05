import { MinusIcon, PickIcon, PlusIcon } from './icons';

/**
 * See-through zoom control at the middle of the map's left edge: +, the
 * current level, −, and under them the Pick from map eyedropper. Hovering
 * the level shows "Adjust map zoom level".
 */
export function LevelControl({
  level,
  canZoomIn,
  canZoomOut,
  onZoom,
  canPick,
  picking,
  onPick,
}: {
  level: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoom: (delta: 1 | -1) => void;
  /** False until the map has loaded. */
  canPick: boolean;
  picking: boolean;
  onPick: () => void;
}) {
  return (
    <div className="level-control" data-testid="zoom-control">
      <button type="button" className="icon-btn" aria-label="Zoom in" disabled={!canZoomIn} onClick={() => onZoom(1)}>
        <PlusIcon />
      </button>
      <span className="level" data-tooltip="Adjust map zoom level" data-testid="zoom-level">
        z{Math.round(level)}
      </span>
      <button type="button" className="icon-btn" aria-label="Zoom out" disabled={!canZoomOut} onClick={() => onZoom(-1)}>
        <MinusIcon />
      </button>
      <span className="level-sep" aria-hidden="true" />
      <button
        type="button"
        className={`icon-btn pick-btn${picking ? ' on' : ''}`}
        aria-label="Pick from map"
        aria-pressed={picking}
        title="Pick from map (I): click a road, area or pin to find its colour. Shift-click keeps picking."
        disabled={!canPick}
        onClick={onPick}
      >
        <PickIcon />
      </button>
    </div>
  );
}
