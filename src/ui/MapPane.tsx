import 'maplibre-gl/dist/maplibre-gl.css';

import { MapLibreMap } from '../map/maplibre';
import { usePickStore } from '../state/pickStore';
import { previewColors, useStyleStore } from '../state/styleStore';
import { useEffect, useRef, useState } from 'react';

import { applyColors, buildStyle, changedColorIds } from '../map/buildStyle';
import { MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_START } from '../map/config';
import { addPinIcon, refreshPinIcons } from '../map/pinIcons';
import { applyPins } from '../map/pinLayers';
import { LevelControl } from './LevelControl';
import { MapPicker } from './MapPicker';

type Failure = 'webgl' | 'tiles' | null;

/**
 * The map side: a real OpenStreetMap map filling the whole pane, the app
 * title, and the zoom control. Scrolling on the map zooms it. The map is
 * drawn with the editor's colours and pins, and follows every edit. With
 * the Colors card's Night switch on, it shows the night colours.
 *
 * The map runs on under the editor (seen blurred through it): its canvas is
 * as wide as the window, with the covered part kept out of the map's
 * centre by padding.
 *
 * Pick from map (the eyedropper in the zoom control) is offered once the
 * map has loaded.
 */
export function MapPane() {
  const container = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [level, setLevel] = useState(MAP_START.zoom);
  const [failure, setFailure] = useState<Failure>(null);
  /** The map, once it has loaded: what Pick from map works on. */
  const [loadedMap, setLoadedMap] = useState<MapLibreMap | null>(null);
  const picking = usePickStore((s) => s.picking);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    // the colours and pins the style was built with; edits made before the style has
    // loaded are applied once it has
    let applied = useStyleStore.getState();
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: el,
        style: buildStyle(applied.previewColorOf, applied.pinOf),
        center: MAP_START.center,
        zoom: MAP_START.zoom,
        minZoom: MAP_MIN_ZOOM,
        maxZoom: MAP_MAX_ZOOM,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      // The map can't be created at all (no WebGL): an external failure to show.
      // oxlint-disable-next-line react/set-state-in-effect
      setFailure('webgl');
      return;
    }
    mapRef.current = map;
    // dev only: lets the browser console inspect the map
    if (import.meta.env.DEV) (window as unknown as { __map?: MapLibreMap }).__map = map;
    map.touchZoomRotate.disableRotation();

    let loaded = false;
    map.on('zoom', () => setLevel(map.getZoom()));
    const sync = () => {
      const now = useStyleStore.getState();
      // the preview shows the day or the night colours, as the Day/Night switch says
      const before = previewColors(applied);
      const after = previewColors(now);
      if (after.standard !== before.standard || after.lowZoom !== before.lowZoom) {
        const changed = changedColorIds(before, after);
        applyColors(map, changed, now.previewColorOf);
        refreshPinIcons(map, changed, now.previewColorOf);
      }
      if (now.pins !== applied.pins) applyPins(map, now.pinOf);
      applied = now;
    };
    // pin icons are drawn on demand, in the current colours
    map.on('styleimagemissing', (e) => {
      addPinIcon(map, (e as { id: string }).id, useStyleStore.getState().previewColorOf);
    });
    map.on('load', () => {
      loaded = true;
      setFailure(null);
      setLoadedMap(map);
      sync();
    });
    const unsubscribe = useStyleStore.subscribe(() => {
      if (loaded) sync();
    });
    // The style or tiles failing before anything has loaded means the map
    // can't be shown (offline, or the tile service is down). Editing still works.
    map.on('error', () => {
      if (!loaded) setFailure('tiles');
    });

    // The pane changes size when the split bar moves, not only with the window:
    // the canvas stays full width, and the part under the editor is padding.
    const fit = () => {
      const cover = Math.max(el.clientWidth - (pane.current?.clientWidth ?? el.clientWidth), 0);
      el.style.setProperty('--cover', `${cover}px`);
      map.resize();
      map.setPadding({ top: 0, bottom: 0, left: 0, right: cover });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    if (pane.current) observer.observe(pane.current);

    return () => {
      unsubscribe();
      observer.disconnect();
      usePickStore.getState().setPicking(false);
      setLoadedMap(null);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const zoomBy = (delta: 1 | -1) => {
    const map = mapRef.current;
    if (!map) return;
    map.zoomTo(Math.round(map.getZoom()) + delta, { duration: 250 });
  };

  return (
    <section ref={pane} className={`map-pane${picking ? ' picking' : ''}`} aria-label="Map preview">
      <div ref={container} className="map-canvas" data-testid="map" />
      <div className="app-title">MapStyleLab</div>
      <LevelControl
        level={level}
        canZoomIn={level < MAP_MAX_ZOOM - 0.01}
        canZoomOut={level > MAP_MIN_ZOOM + 0.01}
        onZoom={zoomBy}
        canPick={loadedMap !== null}
        picking={picking}
        onPick={() => usePickStore.getState().setPicking(!picking)}
      />
      <MapPicker map={loadedMap} pane={pane} />
      {failure && (
        <div className="map-failure" role="alert">
          {failure === 'webgl'
            ? "This browser can't draw the map (WebGL is off or unsupported). You can still edit and save your style."
            : "The map couldn't load. Check your internet connection. You can still edit and save your style."}
        </div>
      )}
    </section>
  );
}
