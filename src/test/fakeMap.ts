/**
 * A stand-in for maplibre-gl's Map (jsdom can't run WebGL). Tests use it via
 * `vi.mock('maplibre-gl', () => fakeMaplibre)`.
 */
type Handler = (e?: unknown) => void;

export class FakeMap {
  static instances: FakeMap[] = [];
  static failNext = false;

  readonly options: Record<string, unknown>;
  zoom: number;
  removed = false;
  zoomToCalls: number[] = [];
  paintCalls: [layer: string, prop: string, value: unknown][] = [];
  private handlers = new Map<string, Handler[]>();
  touchZoomRotate = { disableRotation() {} };

  constructor(options: Record<string, unknown>) {
    if (FakeMap.failNext) {
      FakeMap.failNext = false;
      throw new Error('Failed to initialize WebGL');
    }
    this.options = options;
    this.zoom = options.zoom as number;
    FakeMap.instances.push(this);
  }

  on(type: string, handler: Handler) {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler]);
    return this;
  }

  off(type: string, handler: Handler) {
    this.handlers.set(type, (this.handlers.get(type) ?? []).filter((h) => h !== handler));
    return this;
  }

  fire(type: string, e?: unknown) {
    for (const h of this.handlers.get(type) ?? []) h(e);
  }

  getZoom() {
    return this.zoom;
  }

  zoomTo(z: number) {
    this.zoomToCalls.push(z);
    this.zoom = z;
    this.fire('zoom');
  }

  resize() {}

  padding: Record<string, number> = {};
  setPadding(p: Record<string, number>) {
    this.padding = p;
  }

  setPaintProperty(layer: string, prop: string, value: unknown) {
    this.paintCalls.push([layer, prop, value]);
  }

  filterCalls: [layer: string, filter: unknown][] = [];
  layoutCalls: [layer: string, prop: string, value: unknown][] = [];
  images = new Map<string, unknown>();

  setFilter(layer: string, filter: unknown) {
    this.filterCalls.push([layer, filter]);
  }

  setLayoutProperty(layer: string, prop: string, value: unknown) {
    this.layoutCalls.push([layer, prop, value]);
  }

  hasImage(id: string) {
    return this.images.has(id);
  }

  addImage(id: string, image: unknown) {
    this.images.set(id, image);
  }

  updateImage(id: string, image: unknown) {
    this.images.set(id, image);
  }

  /** What `queryRenderedFeatures` finds (any box); tests set it. */
  rendered: { layer: { id: string }; properties?: Record<string, unknown> }[] = [];
  queryBoxes: unknown[] = [];
  queryRenderedFeatures(box: unknown) {
    this.queryBoxes.push(box);
    return this.rendered;
  }

  doubleClickZoomOn = true;
  doubleClickZoom = {
    enable: () => {
      this.doubleClickZoomOn = true;
    },
    disable: () => {
      this.doubleClickZoomOn = false;
    },
  };

  remove() {
    this.removed = true;
  }

  static get last(): FakeMap {
    return FakeMap.instances[FakeMap.instances.length - 1];
  }
}

export const fakeMaplibre = { Map: FakeMap, setWorkerUrl: (url: string) => { workerUrls.push(url); } };

export const workerUrls: string[] = [];
