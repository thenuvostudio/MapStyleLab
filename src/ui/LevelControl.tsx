import { MinusIcon, PlusIcon } from './icons';

/**
 * See-through zoom control at the middle of the map's left edge: +, the
 * current level, −. Hovering the level shows "Adjust map zoom level".
 */
export function LevelControl({
  level,
  canZoomIn,
  canZoomOut,
  onZoom,
}: {
  level: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoom: (delta: 1 | -1) => void;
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
    </div>
  );
}
