/**
 * MapLibre, set up for Vite. MapLibre looks for its background worker next
 * to its own file, which Vite's dependency pre-bundling (dev) and hashing
 * (build) move; so hand it the worker's real URL.
 */
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(workerUrl);

export { Map as MapLibreMap } from 'maplibre-gl';
