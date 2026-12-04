import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', async () => (await import('./fakeMap')).fakeMaplibre);

import App from '../App';
import type { FileService } from '../io/fileService';
import { initialStyle, useStyleStore } from '../state/styleStore';

const store = () => useStyleStore.getState();

beforeEach(() => useStyleStore.setState(initialStyle()));

const face = (i: number) => screen.getByTestId(`face-${i}`);
const card = (i: number) => within(face(i));
const tick = (i: number) => screen.getByTestId(`ruler-tick-${i}`);
const settle = () => fireEvent.transitionEnd(face(0).parentElement!, { propertyName: 'transform' });
const toggleAdvanced = () => fireEvent.click(screen.getByRole('button', { name: 'Advanced settings' }));
const showColors = () => {
  fireEvent.click(tick(1));
  settle();
};

describe('layout', () => {
  it('shows the basic Pins card first, with Pins and Colors on the ruler', () => {
    render(<App />);
    expect(card(0).getByText('Basic settings')).toBeTruthy();
    expect(card(0).getByRole('heading', { name: 'Pins' })).toBeTruthy();
    // the Colors card is there but hidden until it turns to the front
    expect(card(1).getByText('Colors', { selector: 'h2' })).toBeTruthy();
    expect(tick(0).textContent).toBe('Pins10 of 10 shown');
    expect(tick(1).textContent).toBe('Colors13 colours');
    expect(tick(0).getAttribute('aria-selected')).toBe('true');
    // only the front card shows at rest
    expect(face(0).style.visibility).toBe('visible');
    expect(face(1).style.visibility).toBe('hidden');
    expect(face(1).getAttribute('aria-hidden')).toBe('true');
  });

  it('clicking a tick turns the cylinder; both cards show while turning', () => {
    render(<App />);
    fireEvent.click(tick(1));
    expect(tick(1).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('edit-cylinder').className).toContain('turning');
    expect(face(0).style.visibility).toBe('visible');
    expect(face(1).style.visibility).toBe('visible');
    settle();
    expect(screen.getByTestId('edit-cylinder').className).not.toContain('turning');
    expect(face(0).style.visibility).toBe('hidden');
    expect(face(1).getAttribute('aria-hidden')).toBe('false');
  });

  it('the ruler turns with the arrow keys and the mouse wheel, without looping', () => {
    render(<App />);
    const ruler = screen.getByTestId('ruler');
    fireEvent.keyDown(ruler, { key: 'ArrowRight' });
    expect(tick(1).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(ruler, { key: 'ArrowRight' });
    expect(tick(1).getAttribute('aria-selected')).toBe('true');
    fireEvent.wheel(ruler, { deltaY: -30 });
    expect(tick(1).getAttribute('aria-selected')).toBe('true');
    fireEvent.wheel(ruler, { deltaY: -40 });
    expect(tick(0).getAttribute('aria-selected')).toBe('true');
  });

  it('dragging a card sideways turns to the next one; a short or vertical drag does not', () => {
    render(<App />);
    const stage = screen.getByTestId('edit-cylinder');
    Object.defineProperty(stage, 'clientWidth', { value: 600 });
    fireEvent(window, new Event('resize'));
    const heading = card(0).getByRole('heading', { name: 'Pins' });
    const drag = (from: [number, number], to: [number, number]) => {
      fireEvent.pointerDown(heading, { pointerId: 1, button: 0, clientX: from[0], clientY: from[1] });
      fireEvent.pointerMove(stage, { pointerId: 1, clientX: (from[0] + to[0]) / 2, clientY: (from[1] + to[1]) / 2 });
      fireEvent.pointerMove(stage, { pointerId: 1, clientX: to[0], clientY: to[1] });
      fireEvent.pointerUp(stage, { pointerId: 1, clientX: to[0], clientY: to[1] });
    };
    drag([400, 200], [380, 200]);
    expect(tick(0).getAttribute('aria-selected')).toBe('true');
    drag([400, 200], [400, 50]);
    expect(tick(0).getAttribute('aria-selected')).toBe('true');
  });

  it('the advanced button switches both cards and the ruler counts', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: 'Advanced settings' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    toggleAdvanced();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('data-tooltip')).toBe('Advanced settings: on');
    expect(card(0).getByText('Advanced settings')).toBeTruthy();
    expect(card(1).getByText('Advanced settings')).toBeTruthy();
    expect(tick(0).textContent).toBe('Pins35 of 36 types');
    expect(tick(1).textContent).toBe('Colors159 colours');
  });
});

describe('basic Pins card', () => {
  it('turns a category on and off and moves its zoom', () => {
    render(<App />);
    const row = within(screen.getByTestId('pin-cat-food'));
    expect(row.getByText('from z13')).toBeTruthy();
    fireEvent.click(row.getByRole('button', { name: 'Food & drink zoom: later' }));
    expect(row.getByText('from z14')).toBeTruthy();
    expect(store().pinOf('amenity=pub').pinZoom).toBe(14);

    fireEvent.click(row.getByRole('switch', { name: 'Show Food & drink' }));
    expect(store().pinOf('amenity=cafe').on).toBe(false);
    expect(screen.getByTestId('pin-cat-food').className).toContain('off');
    expect((row.getByRole('button', { name: 'Food & drink zoom: later' }) as HTMLButtonElement).disabled).toBe(true);
    expect(tick(0).textContent).toBe('Pins9 of 10 shown');
  });

  it('notes the pin types the map can\'t show', () => {
    render(<App />);
    const road = screen.getByTestId('pin-cat-road');
    expect(road.textContent).toContain('Traffic lights, Pedestrian crossing, Speed camera: not on this map');
    expect(screen.getByTestId('pin-cat-food').textContent).not.toContain('not on this map');
  });

  it('lists My markers in its own group', () => {
    render(<App />);
    expect(card(0).getByText('My markers', { selector: '.group-label' })).toBeTruthy();
    expect(screen.getByTestId('pin-cat-markers')).toBeTruthy();
  });
});

describe('advanced Pins card', () => {
  it('groups by category, with Food & drink and Parking open', () => {
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: 'Food & drink' });
    expect(within(food).getByRole('button', { name: /Food & drink/, expanded: true })).toBeTruthy();
    expect(within(food).getByText('6/6 shown')).toBeTruthy();
    const big = card(0).getByRole('region', { name: 'Big stores' });
    expect(within(big).getByRole('button', { name: /Big stores/, expanded: false })).toBeTruthy();
  });

  it('edits one pin type: on/off, pin zoom, name zoom', () => {
    render(<App />);
    toggleAdvanced();
    const row = within(screen.getByTestId('pin-row-amenity=cafe'));
    fireEvent.click(row.getByRole('button', { name: 'Café pin zoom: earlier' }));
    expect(store().pinOf('amenity=cafe')).toEqual({ on: true, pinZoom: 14, nameZoom: 16 });
    fireEvent.click(row.getByRole('button', { name: 'Café name zoom: later' }));
    expect(store().pinOf('amenity=cafe').nameZoom).toBe(17);
    fireEvent.click(row.getByRole('switch', { name: 'Show Café' }));
    expect(store().pinOf('amenity=cafe').on).toBe(false);
    expect(row.getAllByText('off')).toHaveLength(2);
    // types without a name show a dash and their name stepper is off
    const crossing = within(screen.getByTestId('pin-row-highway=crossing'));
    expect(crossing.getByText('—')).toBeTruthy();
    expect((crossing.getByRole('button', { name: 'Pedestrian crossing name zoom: later' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('greys out pin types the map can\'t show, but keeps them editable', () => {
    render(<App />);
    toggleAdvanced();
    const signals = screen.getByTestId('pin-row-highway=traffic_signals');
    expect(signals.className).toContain('not-shown');
    expect(signals.title).toMatch(/OpenMapTiles/);
    fireEvent.click(within(signals).getByRole('button', { name: 'Traffic lights pin zoom: later' }));
    expect(store().pinOf('highway=traffic_signals').pinZoom).toBe(16);
    expect(screen.getByTestId('pin-row-barrier=toll_booth').className).not.toContain('not-shown');
  });

  it('the eye hides a whole group and collapses it; again shows all', () => {
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: 'Food & drink' });
    fireEvent.click(within(food).getByRole('button', { name: 'Hide all in Food & drink' }));
    expect(['amenity=restaurant', 'amenity=cafe', 'amenity=bar'].map((id) => store().pinOf(id).on)).toEqual([false, false, false]);
    expect(within(food).getByRole('button', { name: /Food & drink/, expanded: false })).toBeTruthy();
    expect(within(food).getByText('0/6 shown')).toBeTruthy();
    fireEvent.click(within(food).getByRole('button', { name: 'Show all in Food & drink' }));
    expect(store().pinOf('amenity=cafe').on).toBe(true);
  });

  it('bulk buttons shift every pin in the group', () => {
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: 'Food & drink' });
    fireEvent.click(within(food).getByText('All later +1'));
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 15, nameZoom: 17 });
    fireEvent.click(within(food).getByText('All earlier −1'));
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 14, nameZoom: 16 });
  });

  it('groups by zoom level, all open, hidden types last', () => {
    render(<App />);
    toggleAdvanced();
    fireEvent.click(card(0).getByRole('button', { name: 'Zoom level' }));
    const titles = card(0)
      .getAllByRole('region')
      .map((r) => r.getAttribute('aria-label'));
    expect(titles[0]).toBe('Pins from zoom 10 · city');
    expect(titles[titles.length - 1]).toBe('Hidden');
    expect(card(0).getAllByRole('button', { expanded: true })).toHaveLength(titles.length);
    expect(within(card(0).getByRole('region', { name: 'Hidden' })).getByText('1 type')).toBeTruthy();
  });
});

describe('Colors cards', () => {
  it('the basic card has the 13 main colours; the hex code opens a picker that edits live', () => {
    render(<App />);
    showColors();
    expect(card(1).getAllByTestId(/^color-/)).toHaveLength(13);
    fireEvent.click(screen.getByTestId('hex-2.water'));
    const picker = screen.getByRole('dialog', { name: 'Water colour' });
    const input = within(picker).getByLabelText('Water hex value');
    fireEvent.change(input, { target: { value: '#123456' } });
    expect(store().colorOf(2, 'water')).toBe('#123456');
    expect(screen.getByTestId('hex-2.water').textContent).toBe('#123456');
    fireEvent.click(within(picker).getByText('Done'));
    expect(screen.queryByRole('dialog', { name: 'Water colour' })).toBeNull();
  });

  it('the swatch opens the picker too', () => {
    render(<App />);
    showColors();
    fireEvent.click(screen.getByTestId('swatch-8.motorway'));
    expect(screen.getByRole('dialog', { name: 'Motorway colour' })).toBeTruthy();
  });

  it('the advanced card has all 17 categories, searchable', () => {
    render(<App />);
    toggleAdvanced();
    showColors();
    expect(card(1).getAllByRole('region')).toHaveLength(17);
    const search = card(1).getByLabelText('Search colours');
    fireEvent.change(search, { target: { value: 'motorway' } });
    const regions = card(1).getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(regions).toEqual(['Roads (fill)', 'Road outlines (casing)', 'Road labels']);
    expect(card(1).getAllByRole('button', { expanded: true })).toHaveLength(3);
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(card(1).getByText('Nothing matches.')).toBeTruthy();
  });

  it('Roads (fill) switches between Standard and Low zoom colours', () => {
    render(<App />);
    toggleAdvanced();
    showColors();
    const roads = card(1).getByRole('region', { name: 'Roads (fill)' });
    expect(within(roads).getByTestId('hex-8.motorway').textContent).toBe('#e892a2');
    fireEvent.click(within(roads).getByRole('button', { name: 'Low zoom' }));
    expect(within(roads).getByTestId('hex-8.motorway').textContent).toBe('#e66e89');
    fireEvent.click(within(roads).getByTestId('hex-8.motorway'));
    fireEvent.change(screen.getByLabelText('Motorway hex value'), { target: { value: '#000000' } });
    expect(store().colorOf(8, 'motorway', true)).toBe('#000000');
    expect(store().colorOf(8, 'motorway')).toBe('#e892a2');
  });

  it('colours the map cannot show are dimmed, with the reason', () => {
    render(<App />);
    toggleAdvanced();
    showColors();
    const office = screen.getByTestId('color-4.b-office');
    expect(office.className).toContain('not-shown');
    expect(office.title).toContain('kind of building');
    expect(screen.getByTestId('color-4.building').className).not.toContain('not-shown');
  });
});

describe('Tools dialog', () => {
  const files = (text: string): FileService & { saved: [string, string][] } => {
    const saved: [string, string][] = [];
    return { saved, pickXml: async () => ({ name: 'mine.render.xml', text }), saveXml: (n, c) => saved.push([n, c]) };
  };

  it('imports and saves colours and pins', async () => {
    const f = files(
      '<renderingStyle><renderingConstant name="osmEditor.c2.water" value="#123456"/><renderingConstant name="osmEditor.pin.amenity=cafe" value="off,12,none"/></renderingStyle>',
    );
    render(<App files={f} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    const tools = screen.getByRole('dialog', { name: 'Tools' });
    expect(within(tools).getByText('mapstylelab.render.xml')).toBeTruthy();
    await act(async () => fireEvent.click(within(tools).getByText('Import XML')));
    expect(within(tools).getByRole('status').textContent).toBe(
      'Imported “mine.render.xml” (1 colour, 1 pin). 170 colours not in this file kept their current value.',
    );
    expect(store().colorOf(2, 'water')).toBe('#123456');
    expect(store().pinOf('amenity=cafe').on).toBe(false);

    act(() => store().setColor(1, 'land', '#abcdef'));
    expect(within(tools).getByText('mine.render.xml · unsaved changes')).toBeTruthy();
    fireEvent.click(within(tools).getByText('Save XML'));
    expect(f.saved[0][0]).toBe('mine.render.xml');
    expect(f.saved[0][1]).toContain('name="osmEditor.c1.land" value="#abcdef"');
    expect(f.saved[0][1]).toContain('name="osmEditor.pin.amenity=cafe" value="off,12,none"');
    expect(store().dirty).toBe(false);

    fireEvent.click(within(tools).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Tools' })).toBeNull();
  });

  it('says so when a file is not XML, and changes nothing', async () => {
    render(<App files={files('hello')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    await act(async () => fireEvent.click(screen.getByText('Import XML')));
    expect(screen.getByRole('status').textContent).toBe('“mine.render.xml” is not a valid XML file. Nothing was changed.');
    expect(store().fileName).toBe('mapstylelab.render.xml');
  });
});
