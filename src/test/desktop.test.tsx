import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', async () => (await import('./fakeMap')).fakeMaplibre);

import App from '../App';
import { MAP_MAX_ZOOM, MAP_MIN_ZOOM, TILES_URL } from '../map/config';
import { initialStyle, useStyleStore } from '../state/styleStore';
import { FakeMap } from './fakeMap';

beforeEach(() => {
  useStyleStore.setState(initialStyle());
  FakeMap.instances = [];
  FakeMap.failNext = false;
});

describe('map side', () => {
  it('opens a real map on Vancouver at zoom 13', () => {
    render(<App />);
    const opts = FakeMap.last.options;
    const style = opts.style as { sources: Record<string, { url?: string }>; layers: { id: string }[] };
    expect(style.sources.openmaptiles.url).toBe(TILES_URL);
    expect(style.layers[0].id).toBe('background');
    expect(opts.center).toEqual([-123.1207, 49.2827]);
    expect(opts.zoom).toBe(13);
    expect(opts.container).toBe(screen.getByTestId('map'));
    expect(screen.getByText('MapStyleLab')).toBeTruthy();
    expect(screen.getByTestId('zoom-level').textContent).toBe('z13');
  });

  it('the zoom level shows the tooltip text', () => {
    render(<App />);
    expect(screen.getByTestId('zoom-level').getAttribute('data-tooltip')).toBe('Adjust map zoom level');
  });

  it('+ and − step one whole level and the label follows the map', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Zoom in'));
    expect(FakeMap.last.zoomToCalls).toEqual([14]);
    expect(screen.getByTestId('zoom-level').textContent).toBe('z14');
    fireEvent.click(screen.getByLabelText('Zoom out'));
    fireEvent.click(screen.getByLabelText('Zoom out'));
    expect(screen.getByTestId('zoom-level').textContent).toBe('z12');
    // scrolling on the map zooms it too (MapLibre's own wheel zoom)
    act(() => {
      FakeMap.last.zoom = 15.6;
      FakeMap.last.fire('zoom');
    });
    expect(screen.getByTestId('zoom-level').textContent).toBe('z16');
  });

  it('disables + and − at the ends of the zoom range', () => {
    render(<App />);
    act(() => {
      FakeMap.last.zoom = MAP_MAX_ZOOM;
      FakeMap.last.fire('zoom');
    });
    expect((screen.getByLabelText('Zoom in') as HTMLButtonElement).disabled).toBe(true);
    act(() => {
      FakeMap.last.zoom = MAP_MIN_ZOOM;
      FakeMap.last.fire('zoom');
    });
    expect((screen.getByLabelText('Zoom out') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Zoom in') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says so when the map cannot load, but not for errors after it loaded', () => {
    render(<App />);
    act(() => FakeMap.last.fire('error'));
    expect(screen.getByRole('alert').textContent).toContain("The map couldn't load");
    act(() => FakeMap.last.fire('load'));
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => FakeMap.last.fire('error'));
    expect(screen.queryByRole('alert')).toBeNull();
    // the editor is still there
    expect(screen.getByRole('region', { name: 'Editor' })).toBeTruthy();
  });

  it('explains when the browser cannot draw maps at all', () => {
    FakeMap.failNext = true;
    render(<App />);
    expect(screen.getByRole('alert').textContent).toContain('WebGL');
  });

  it('runs the map on under the editor, keeping the covered part out of its centre', () => {
    render(<App />);
    // jsdom has no layout, so nothing is covered; the browser pads by the editor's width
    expect(FakeMap.last.padding).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  it('removes the map on unmount', () => {
    const { unmount } = render(<App />);
    unmount();
    expect(FakeMap.last.removed).toBe(true);
  });
});

describe('map colours', () => {
  it('draws the map with the current colours', () => {
    useStyleStore.getState().setColor(1, 'land', '#101010');
    render(<App />);
    const style = FakeMap.last.options.style as { layers: { paint?: Record<string, unknown> }[] };
    expect(style.layers[0].paint?.['background-color']).toBe('#101010');
  });

  it('repaints when a colour changes, including edits made while loading', () => {
    render(<App />);
    act(() => useStyleStore.getState().setColor(2, 'water', '#222222'));
    expect(FakeMap.last.paintCalls).toEqual([]);
    act(() => FakeMap.last.fire('load'));
    expect(FakeMap.last.paintCalls).toContainEqual(['water', 'fill-color', '#222222']);

    FakeMap.last.paintCalls = [];
    act(() => useStyleStore.getState().setColor(1, 'land', '#333333'));
    expect(FakeMap.last.paintCalls).toEqual([['background', 'background-color', '#333333']]);

    // pin edits don't touch colours
    FakeMap.last.paintCalls = [];
    act(() => useStyleStore.getState().stepPin('amenity=cafe', 1));
    expect(FakeMap.last.paintCalls).toEqual([]);
  });

  it('switches to the night colours and back with the Day / Night switch', () => {
    render(<App />);
    act(() => FakeMap.last.fire('load'));
    FakeMap.last.paintCalls = [];
    act(() => useStyleStore.getState().setNightMode(true));
    expect(FakeMap.last.paintCalls).toContainEqual(['background', 'background-color', '#121926']);
    expect(FakeMap.last.paintCalls).toContainEqual(['water', 'fill-color', '#103866']);
    // night edits show while Night is on; day edits wait
    FakeMap.last.paintCalls = [];
    act(() => useStyleStore.getState().setColor(2, 'water', '#010101', false, true));
    expect(FakeMap.last.paintCalls).toContainEqual(['water', 'fill-color', '#010101']);
    FakeMap.last.paintCalls = [];
    act(() => useStyleStore.getState().setColor(2, 'water', '#020202'));
    expect(FakeMap.last.paintCalls).toEqual([]);
    act(() => useStyleStore.getState().setNightMode(false));
    expect(FakeMap.last.paintCalls).toContainEqual(['water', 'fill-color', '#020202']);
    expect(FakeMap.last.paintCalls).toContainEqual(['background', 'background-color', '#f2efe9']);
  });

  it('follows an imported style file', () => {
    render(<App />);
    act(() => FakeMap.last.fire('load'));
    act(() => {
      useStyleStore
        .getState()
        .importXml('x.xml', '<renderingStyle><renderingConstant name="osmEditor.c8.motorway" value="#0000ff"/></renderingStyle>');
    });
    const calls = FakeMap.last.paintCalls.filter(([l]) => l === 'ground-motorway');
    expect(calls).toHaveLength(1);
    expect(calls[0][2]).toEqual(['step', ['zoom'], '#e66e89', 13, '#0000ff']);
  });
});

describe('map pins', () => {
  it('draws pins from the current settings and follows pin edits after loading', () => {
    useStyleStore.getState().setPinsOn(['amenity=cafe'], false);
    render(<App />);
    const style = FakeMap.last.options.style as { layers: { id: string; filter?: unknown }[] };
    expect(JSON.stringify(style.layers.find((l) => l.id === 'pin-food-and-drink')?.filter)).not.toContain('"cafe"');

    act(() => useStyleStore.getState().stepPin('amenity=restaurant', 1));
    expect(FakeMap.last.filterCalls).toEqual([]); // not loaded yet
    act(() => FakeMap.last.fire('load'));
    const food = FakeMap.last.filterCalls.find(([l]) => l === 'pin-food-and-drink');
    const restaurant = useStyleStore.getState().pinOf('amenity=restaurant').pinZoom;
    expect(JSON.stringify(food?.[1])).toContain(`[">=",["zoom"],${restaurant}]`);

    FakeMap.last.filterCalls = [];
    act(() => useStyleStore.getState().setColor(1, 'land', '#333333'));
    expect(FakeMap.last.filterCalls).toEqual([]); // colour edits don't touch pins
  });
});

describe('split bar', () => {
  const left = () => screen.getByTestId('map').closest('.split-left') as HTMLElement;

  it('starts at 40/60 and moves with the keyboard, within 25–75%', () => {
    render(<App />);
    const bar = screen.getByRole('separator');
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(left().style.flexBasis).toBe('40%');
    fireEvent.keyDown(bar, { key: 'ArrowRight' });
    expect(bar.getAttribute('aria-valuenow')).toBe('42');
    fireEvent.keyDown(bar, { key: 'End' });
    expect(bar.getAttribute('aria-valuenow')).toBe('75');
    fireEvent.keyDown(bar, { key: 'ArrowRight', shiftKey: true });
    expect(bar.getAttribute('aria-valuenow')).toBe('75');
    fireEvent.keyDown(bar, { key: 'Home' });
    expect(bar.getAttribute('aria-valuenow')).toBe('25');
  });

  it('drags to resize, clamped', () => {
    render(<App />);
    const bar = screen.getByRole('separator');
    const view = bar.parentElement as HTMLElement;
    view.getBoundingClientRect = () => ({ left: 0, width: 1000, top: 0, height: 800 }) as DOMRect;
    fireEvent.pointerDown(bar, { pointerId: 1, clientX: 400 });
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 600 });
    expect(left().style.flexBasis).toBe('60%');
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 950 });
    expect(left().style.flexBasis).toBe('75%');
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 10 });
    expect(left().style.flexBasis).toBe('25%');
    fireEvent.pointerUp(bar, { pointerId: 1 });
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 500 });
    expect(left().style.flexBasis).toBe('25%');
  });
});
