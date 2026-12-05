import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', async () => (await import('./fakeMap')).fakeMaplibre);

import App from '../App';
import { basicPinCategories, pinCategories, pinTypes, pinTypesOf } from '../data/pins';
import type { FileService } from '../io/fileService';
import { unavailablePins } from '../map/pinLayers';
import { pickTargets } from '../map/pickTargets';
import { initialPick, usePickStore } from '../state/pickStore';
import { initialStyle, useStyleStore } from '../state/styleStore';

const store = () => useStyleStore.getState();

beforeEach(() => {
  useStyleStore.setState(initialStyle());
  usePickStore.setState(initialPick());
});

const face = (i: number) => screen.getByTestId(`face-${i}`);
const card = (i: number) => within(face(i));
const tick = (i: number) => screen.getByTestId(`ruler-tick-${i}`);
const settle = () => fireEvent.transitionEnd(face(0).parentElement!, { propertyName: 'transform' });
const toggleAdvanced = () => fireEvent.click(screen.getByRole('button', { name: 'Advanced settings' }));
/** Turns to the Colors card: its tick, or (advanced) its first category's. */
const showColors = () => {
  fireEvent.click(screen.getAllByRole('tab').find((t) => t.textContent!.includes('Colors'))!);
  settle();
};

describe('layout', () => {
  it('shows the basic Pins card first, with Pins and Colors on the ruler', () => {
    render(<App />);
    expect(card(0).getByText('Basic settings')).toBeTruthy();
    expect(card(0).getByRole('heading', { name: 'Pins' })).toBeTruthy();
    // the Colors card is there but hidden until it turns to the front
    expect(card(1).getByText('Colors', { selector: 'h2' })).toBeTruthy();
    expect(tick(0).textContent).toBe(`Pins${basicPinCategories.length} of ${basicPinCategories.length} shown`);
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
    // the ruler lists every pin category, then every colour category
    const ticks = screen.getAllByRole('tab');
    expect(ticks).toHaveLength(pinCategories.length + 17);
    const first = pinCategories[0];
    const n = pinTypesOf(first.id).length;
    expect(tick(0).textContent).toBe(`${first.label}Pins · ${n}/${n} shown`);
    expect(tick(pinCategories.length).textContent).toBe('Land & backgroundColors · 3 colours');
    // it starts on Food and Drink
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(/^Food and Drink/);
    // and goes back to the two cards
    toggleAdvanced();
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });

  it('advanced: moving the ruler glides to a category, then opens it and closes the last one', async () => {
    render(<App />);
    toggleAdvanced();
    const isOpen = (c: number, name: string) =>
      card(c).getByRole('region', { name }).querySelector('.gtoggle')!.getAttribute('aria-expanded') === 'true';
    expect(isOpen(0, 'Food and Drink')).toBe(true);
    const ruler = screen.getByTestId('ruler');
    const at = pinCategories.findIndex((c) => c.label === 'Food and Drink');
    fireEvent.keyDown(ruler, { key: 'ArrowRight' });
    const next = pinCategories[at + 1].label;
    // highlighted at once; opened (and the last one closed) once the card has glided there
    expect(card(0).getByRole('region', { name: next }).className).toContain('focused');
    expect(card(0).getByRole('region', { name: 'Food and Drink' }).className).not.toContain('focused');
    expect(isOpen(0, 'Food and Drink')).toBe(true);
    await waitFor(() => expect(isOpen(0, next)).toBe(true));
    expect(isOpen(0, 'Food and Drink')).toBe(false);
    // past the last pin category: the Colors card, its last category open
    fireEvent.keyDown(ruler, { key: 'End' });
    settle();
    expect(tick(0).getAttribute('aria-selected')).toBe('false');
    expect(face(1).getAttribute('aria-hidden')).not.toBe('true');
    const last = screen.getByRole('tab', { selected: true }).querySelector('.label')!.textContent!;
    await waitFor(() => expect(isOpen(1, last)).toBe(true));
    fireEvent.click(screen.getAllByRole('tab').find((t) => t.textContent!.startsWith('Roads (fill)'))!);
    await waitFor(() => expect(isOpen(1, 'Roads (fill)')).toBe(true));
    expect(isOpen(1, last)).toBe(false);
    // turning back to Pins returns to the category last used there
    fireEvent.click(screen.getAllByRole('tab')[at + 1]);
    settle();
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(new RegExp(`^${next}`));
    expect(isOpen(0, next)).toBe(true);
  });
});

describe('basic Pins card', () => {
  const FOOD = 'food-and-drink';

  it('has one row per section of the style, each with only a switch', () => {
    render(<App />);
    for (const c of basicPinCategories) expect(screen.getByTestId(`pin-cat-${c.id}`).textContent).toContain(c.label);
    // these sections are only on the advanced card
    for (const id of ['passable-barriers', 'impassable-barriers', 'public-transport-mode-icons', 'car-profile-priority-icons', 'pedestrian-profile-priority-icons']) {
      expect(screen.queryByTestId(`pin-cat-${id}`), id).toBeNull();
    }
    expect(basicPinCategories).toHaveLength(pinCategories.length - 5);
    const row = within(screen.getByTestId(`pin-cat-${FOOD}`));
    expect(row.queryAllByRole('button')).toHaveLength(0); // no zoom stepper
    expect(row.getByRole('switch', { name: 'Show Food and Drink' })).toBeTruthy();
  });

  it('turns a whole section on and off', () => {
    render(<App />);
    const row = within(screen.getByTestId(`pin-cat-${FOOD}`));
    fireEvent.click(row.getByRole('switch', { name: 'Show Food and Drink' }));
    expect(pinTypesOf(FOOD).every((t) => !store().pinOf(t.id).on)).toBe(true);
    expect(screen.getByTestId(`pin-cat-${FOOD}`).className).toContain('off');
    expect(tick(0).textContent).toBe(`Pins${basicPinCategories.length - 1} of ${basicPinCategories.length} shown`);
    fireEvent.click(row.getByRole('switch', { name: 'Show Food and Drink' }));
    expect(pinTypesOf(FOOD).every((t) => store().pinOf(t.id).on)).toBe(true);
  });

  it('counts the pin types the map can\'t show', () => {
    render(<App />);
    const traffic = pinTypesOf('traffic-transportation');
    const missing = traffic.filter((t) => t.id in unavailablePins).length;
    expect(screen.getByTestId('pin-cat-traffic-transportation').textContent).toContain(
      `${missing} of ${traffic.length} types not on this map`,
    );
    const shops = pinTypesOf('shops');
    expect(shops.some((t) => t.id in unavailablePins)).toBe(true);
    expect(screen.getByTestId('pin-cat-markers').textContent).not.toContain('not on this map');
  });

  it('lists My markers in its own group', () => {
    render(<App />);
    expect(card(0).getByText('My markers', { selector: '.group-label' })).toBeTruthy();
    expect(screen.getByTestId('pin-cat-markers')).toBeTruthy();
  });
});

describe('advanced Pins card', () => {
  const FOOD = 'Food and Drink';
  const openGroup = (name: string) => fireEvent.click(card(0).getByRole('button', { name: new RegExp(`^${name}`) }));

  it('big sections show their types in sub-groups', () => {
    // the rows of big groups are built a batch per frame: run the frames on a fake clock
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    try {
      render(<App />);
      toggleAdvanced();
      openGroup('Other amenities');
      const other = card(0).getByRole('region', { name: 'Other amenities' });
      expect(within(other).getByText(/^Money & banking · \d+$/)).toBeTruthy();
      expect(within(other).queryByText(/^Offices · \d+$/)).toBeNull();
      // each batch asks for the next frame once it is on screen
      for (let i = 0; i < 40; i++) act(() => vi.advanceTimersToNextFrame());
      expect(within(other).getByText(/^Offices · \d+$/)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('groups by section, with Food and Drink open', () => {
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: FOOD });
    expect(within(food).getByRole('button', { name: new RegExp(FOOD), expanded: true })).toBeTruthy();
    const n = pinTypesOf('food-and-drink').length;
    expect(within(food).getByText(`${n}/${n} shown`)).toBeTruthy();
    const shops = card(0).getByRole('region', { name: 'Shops' });
    expect(within(shops).getByRole('button', { name: /Shops/, expanded: false })).toBeTruthy();
    // a closed group builds no rows
    expect(screen.queryByTestId('pin-row-shop=bakery')).toBeNull();
    openGroup('Shops');
    expect(screen.getByTestId('pin-row-shop=bakery')).toBeTruthy();
  });

  it('edits one pin type: on/off, pin zoom, name zoom', () => {
    useStyleStore.setState({ pins: { ...store().pins, 'amenity=cafe': { on: true, pinZoom: 15, nameZoom: 16 } } });
    render(<App />);
    toggleAdvanced();
    const row = within(screen.getByTestId('pin-row-amenity=cafe'));
    fireEvent.click(row.getByRole('button', { name: 'Cafe pin zoom: earlier' }));
    expect(store().pinOf('amenity=cafe')).toEqual({ on: true, pinZoom: 14, nameZoom: 16 });
    fireEvent.click(row.getByRole('button', { name: 'Cafe name zoom: later' }));
    expect(store().pinOf('amenity=cafe').nameZoom).toBe(17);
    fireEvent.click(row.getByRole('switch', { name: 'Show Cafe' }));
    expect(store().pinOf('amenity=cafe').on).toBe(false);
    expect(row.getAllByText('off')).toHaveLength(2);
  });

  it('shows the default zooms for reference, bold when changed', () => {
    render(<App />);
    toggleAdvanced();
    const cafe = pinTypes.find((t) => t.id === 'amenity=cafe')!;
    const row = screen.getByTestId('pin-row-amenity=cafe');
    const hints = () => [...row.querySelectorAll('.zdefault')];
    expect(hints().map((h) => h.textContent)).toEqual([`default ${cafe.pinZoom}`, `default ${cafe.nameZoom}`]);
    expect(hints().some((h) => h.classList.contains('changed'))).toBe(false);
    fireEvent.click(within(row).getByRole('button', { name: 'Cafe pin zoom: later' }));
    expect(hints()[0].classList.contains('changed')).toBe(true);
    expect(hints()[0].textContent).toBe(`default ${cafe.pinZoom}`);
  });

  it('types without a name show a dash and their name stepper is off', () => {
    useStyleStore.setState({ pins: { ...store().pins, 'highway=crossing': { on: true, pinZoom: 17, nameZoom: 23 } } });
    render(<App />);
    toggleAdvanced();
    openGroup('Traffic \\+ Transportation');
    const crossing = within(screen.getByTestId('pin-row-highway=crossing'));
    expect(crossing.getByText('—')).toBeTruthy();
    expect((crossing.getByRole('button', { name: 'Crossing name zoom: later' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('greys out pin types the map can\'t show, but keeps them editable', () => {
    render(<App />);
    toggleAdvanced();
    openGroup('Traffic \\+ Transportation');
    const signals = screen.getByTestId('pin-row-highway=traffic_signals');
    expect(signals.className).toContain('not-shown');
    expect(signals.title).toMatch(/OpenMapTiles/);
    const before = store().pinOf('highway=traffic_signals').pinZoom;
    fireEvent.click(within(signals).getByRole('button', { name: 'Traffic signals pin zoom: earlier' }));
    expect(store().pinOf('highway=traffic_signals').pinZoom).toBe(before - 1);
    expect(screen.getByTestId('pin-row-amenity=cafe').className).not.toContain('not-shown');
  });

  it('the eye hides a whole group and collapses it; again shows all', () => {
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: FOOD });
    const n = pinTypesOf('food-and-drink').length;
    fireEvent.click(within(food).getByRole('button', { name: `Hide all in ${FOOD}` }));
    expect(pinTypesOf('food-and-drink').every((t) => !store().pinOf(t.id).on)).toBe(true);
    expect(within(food).getByRole('button', { name: new RegExp(FOOD), expanded: false })).toBeTruthy();
    expect(within(food).getByText(`0/${n} shown`)).toBeTruthy();
    fireEvent.click(within(food).getByRole('button', { name: `Show all in ${FOOD}` }));
    expect(store().pinOf('amenity=cafe').on).toBe(true);
  });

  it('bulk buttons shift every pin in the group', () => {
    useStyleStore.setState({ pins: { ...store().pins, 'amenity=restaurant': { on: true, pinZoom: 14, nameZoom: 16 } } });
    render(<App />);
    toggleAdvanced();
    const food = card(0).getByRole('region', { name: FOOD });
    fireEvent.click(within(food).getByText('All later +1'));
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 15, nameZoom: 17 });
    fireEvent.click(within(food).getByText('All earlier −1'));
    expect(store().pinOf('amenity=restaurant')).toEqual({ on: true, pinZoom: 14, nameZoom: 16 });
  });

  it('groups by zoom level, closed, hidden types last', () => {
    store().setPinsOn(['amenity=cafe', 'amenity=bar'], false);
    render(<App />);
    toggleAdvanced();
    fireEvent.click(card(0).getByRole('button', { name: 'Zoom level' }));
    const titles = card(0)
      .getAllByRole('region')
      .map((r) => r.getAttribute('aria-label'));
    expect(titles[0]).toMatch(/^Pins from zoom \d+ · /);
    expect(titles[titles.length - 1]).toBe('Hidden');
    expect(card(0).queryAllByRole('button', { expanded: true })).toHaveLength(0);
    expect(within(card(0).getByRole('region', { name: 'Hidden' })).getByText('2 types')).toBeTruthy();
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

  it('Cancel puts back the colour the picker opened with', () => {
    render(<App />);
    showColors();
    fireEvent.click(screen.getByTestId('hex-2.water'));
    const picker = screen.getByRole('dialog', { name: 'Water colour' });
    fireEvent.change(within(picker).getByLabelText('Water hex value'), { target: { value: '#123456' } });
    fireEvent.change(within(picker).getByLabelText('Water hex value'), { target: { value: '#654321' } });
    expect(store().colorOf(2, 'water')).toBe('#654321');
    fireEvent.click(within(picker).getByText('Cancel'));
    expect(screen.queryByRole('dialog', { name: 'Water colour' })).toBeNull();
    expect(store().colorOf(2, 'water')).toBe('#aad3df');
    expect(screen.getByTestId('hex-2.water').textContent).toBe('#aad3df');
    // nothing was changed, so there is nothing to save
    expect(store().dirty).toBe(false);
  });

  it('Cancel at night puts back the night colour only', () => {
    render(<App />);
    showColors();
    fireEvent.click(card(1).getByRole('button', { name: 'Night' }));
    fireEvent.click(screen.getByTestId('hex-2.water'));
    fireEvent.change(screen.getByLabelText('Water hex value'), { target: { value: '#000000' } });
    fireEvent.click(screen.getByText('Cancel'));
    expect(store().colorOf(2, 'water', false, true)).toBe('#103866');
    expect(store().colorOf(2, 'water')).toBe('#aad3df');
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

  it('Day / Night switches the colours shown and edited, and marks shared night colours', () => {
    useStyleStore.setState({ nightShared: { 'c2.water': true } });
    render(<App />);
    showColors();
    expect(screen.getByTestId('hex-2.water').textContent).toBe('#aad3df');
    expect(screen.queryByTestId('shared-2.water')).toBeNull();
    fireEvent.click(card(1).getByRole('button', { name: 'Night' }));
    expect(store().nightMode).toBe(true);
    expect(screen.getByTestId('hex-2.water').textContent).toBe('#103866');
    expect(screen.getByTestId('shared-2.water')).toBeTruthy();
    expect(screen.getByTestId('color-2.water').title).toContain('same night colour');
    expect(screen.getByTestId('color-2.water').className).not.toContain('not-shown');
    fireEvent.click(screen.getByTestId('hex-2.water'));
    fireEvent.change(screen.getByLabelText('Water hex value'), { target: { value: '#000000' } });
    expect(store().colorOf(2, 'water', false, true)).toBe('#000000');
    expect(store().colorOf(2, 'water')).toBe('#aad3df');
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

describe('jump to a pick from the map', () => {
  /** The first target of a feature of [layer] picked at [zoom]. */
  const pick = (layer: string, properties: Record<string, unknown> = {}, zoom = 15) =>
    act(() => usePickStore.getState().requestFocus(pickTargets([{ layer: { id: layer }, properties }], zoom)[0]));
  const isOpen = (c: number, name: string) =>
    card(c).getByRole('region', { name }).querySelector('.gtoggle')!.getAttribute('aria-expanded') === 'true';
  const flashing = (testId: string) => screen.getByTestId(testId).hasAttribute('data-flash');
  const slow = { timeout: 3000 };

  it('a colour turns Advanced on, opens its category and flashes its row', async () => {
    render(<App />);
    pick('building');
    settle();
    expect(screen.getByRole('button', { name: 'Advanced settings' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(/^Buildings/);
    expect(face(1).getAttribute('aria-hidden')).not.toBe('true');
    await waitFor(() => expect(isOpen(1, 'Buildings')).toBe(true));
    await waitFor(() => expect(flashing('color-4.building')).toBe(true), slow);
    expect(isOpen(1, 'Land & background')).toBe(false);
  });

  it('clears the colour search so the row can be seen', async () => {
    render(<App />);
    toggleAdvanced();
    showColors();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search colours' }), { target: { value: 'park' } });
    expect(screen.queryByTestId('color-4.building')).toBeNull();
    pick('building');
    expect((screen.getByRole('searchbox', { name: 'Search colours' }) as HTMLInputElement).value).toBe('');
    await waitFor(() => expect(flashing('color-4.building')).toBe(true), slow);
  });

  it('a road picked below zoom 13 shows its Low zoom colour; above, its standard one', () => {
    render(<App />);
    const road = 'ground-motorway';
    pick(road, {}, 12);
    expect(store().variantOf(8)).toBe(1);
    pick(road, {}, 14);
    expect(store().variantOf(8)).toBe(0);
  });

  it('a pin opens its category, builds its row at once and flashes it', async () => {
    render(<App />);
    const last = pinTypesOf('shops').filter((t) => !(t.id in unavailablePins)).at(-1)!;
    const subclass = last.id.slice(last.id.indexOf('=') + 1);
    pick('pin-shops', { class: 'shop', subclass }, 17);
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(/^Shops/);
    await waitFor(() => expect(isOpen(0, 'Shops')).toBe(true));
    // far down a ~190-row group, yet there without waiting for the batches
    expect(screen.getByTestId(`pin-row-${last.id}`)).toBeTruthy();
    await waitFor(() => expect(flashing(`pin-row-${last.id}`)).toBe(true), slow);
  });

  it('picking the same thing again flashes it again', async () => {
    render(<App />);
    pick('building');
    settle();
    await waitFor(() => expect(flashing('color-4.building')).toBe(true), slow);
    await waitFor(() => expect(flashing('color-4.building')).toBe(false), slow);
    pick('building');
    await waitFor(() => expect(flashing('color-4.building')).toBe(true), slow);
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
    // the dialog closes and a toast says what was read
    expect(screen.queryByRole('dialog', { name: 'Tools' })).toBeNull();
    const toast = () => document.querySelector('.toast');
    expect(toast()!.textContent).toBe(
      'Imported “mine.render.xml” (1 colour, 1 pin). 170 colours not in this file kept their current value.',
    );
    expect(store().colorOf(2, 'water')).toBe('#123456');
    expect(store().pinOf('amenity=cafe').on).toBe(false);

    act(() => store().setColor(1, 'land', '#abcdef'));
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    const again = screen.getByRole('dialog', { name: 'Tools' });
    expect(within(again).getByText('mine.render.xml · unsaved changes')).toBeTruthy();
    fireEvent.click(within(again).getByText('Save XML'));
    expect(f.saved[0][0]).toBe('mine.render.xml');
    expect(f.saved[0][1]).toContain('name="osmEditor.c1.land" value="#abcdef"');
    expect(f.saved[0][1]).toContain('name="osmEditor.pin.amenity=cafe" value="off,12,none"');
    expect(store().dirty).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Tools' })).toBeNull();
    expect(toast()!.textContent).toBe('Saved “mine.render.xml”.');
    // it goes once it has faded out
    // (jsdom's AnimationEvent leaves out animationName, so set it by hand)
    const end = new Event('animationend', { bubbles: true });
    Object.defineProperty(end, 'animationName', { value: 'toast-out' });
    act(() => {
      toast()!.dispatchEvent(end);
    });
    expect(toast()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Tools' })).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Tools' })).toBeNull();
  });

  it('says so when a file is not XML, and changes nothing', async () => {
    render(<App files={files('hello')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    await act(async () => fireEvent.click(screen.getByText('Import XML')));
    // a bad file is reported in the dialog, which stays open to pick another
    const tools = screen.getByRole('dialog', { name: 'Tools' });
    expect(within(tools).getByRole('status').textContent).toBe('“mine.render.xml” is not a valid XML file. Nothing was changed.');
    expect(document.querySelector('.toast')).toBeNull();
    expect(store().fileName).toBe('mapstylelab.render.xml');
  });
});
