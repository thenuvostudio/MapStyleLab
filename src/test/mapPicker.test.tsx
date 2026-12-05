import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', async () => (await import('./fakeMap')).fakeMaplibre);

import App from '../App';
import { initialPick, usePickStore } from '../state/pickStore';
import { initialStyle, useStyleStore } from '../state/styleStore';
import { FakeMap } from './fakeMap';

beforeEach(() => {
  useStyleStore.setState(initialStyle());
  usePickStore.setState(initialPick());
  FakeMap.instances = [];
  FakeMap.failNext = false;
});

const pickButton = () => screen.getByRole('button', { name: 'Pick from map' }) as HTMLButtonElement;
const loaded = () => {
  render(<App />);
  act(() => FakeMap.last.fire('load'));
};
const clickMap = (x = 100, y = 120) => act(() => FakeMap.last.fire('click', { point: { x, y } }));
const picking = () => usePickStore.getState().picking;
const focused = () => usePickStore.getState().focus?.target;

describe('Pick from map', () => {
  it('is offered once the map has loaded', () => {
    render(<App />);
    expect(pickButton().disabled).toBe(true);
    act(() => FakeMap.last.fire('load'));
    expect(pickButton().disabled).toBe(false);
  });

  it('the button turns picking on and off, with a hint and a crosshair', () => {
    loaded();
    fireEvent.click(pickButton());
    expect(pickButton().getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('Click the map to find its colour');
    expect(screen.getByLabelText('Map preview').className).toContain('picking');
    expect(FakeMap.last.doubleClickZoomOn).toBe(false);
    fireEvent.click(pickButton());
    expect(picking()).toBe(false);
    expect(screen.queryByRole('status')).toBeNull();
    expect(FakeMap.last.doubleClickZoomOn).toBe(true);
  });

  it('a click on the map does nothing until picking is on', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    clickMap();
    expect(focused()).toBeUndefined();
  });

  it('one thing found: the editor jumps to it and picking stops', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'landcover-park' }, properties: { subclass: 'park' } }];
    fireEvent.click(pickButton());
    clickMap(100, 120);
    expect(FakeMap.last.queryBoxes.at(-1)).toEqual([[96, 116], [104, 124]]);
    expect(focused()).toMatchObject({ kind: 'color', id: 'c3.park' });
    expect(picking()).toBe(false);
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(/^Nature & green areas/);
  });

  it('several things found: a list to choose from, top-most first', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    fireEvent.click(pickButton());
    clickMap();
    const list = screen.getByRole('menu', { name: "What's here" });
    const items = within(list).getAllByRole('menuitem');
    expect(items.map((b) => b.getAttribute('aria-label'))).toEqual(['Building, Buildings', 'Building outline, Buildings']);
    expect(document.activeElement).toBe(items[0]);
    expect(focused()).toBeUndefined();
    fireEvent.click(items[1]);
    expect(focused()).toMatchObject({ kind: 'color', id: 'c4.building-outline' });
    expect(picking()).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('lists a pin as a pin, with its category', () => {
    loaded();
    FakeMap.last.zoom = 17;
    FakeMap.last.rendered = [{ layer: { id: 'pin-food-and-drink' }, properties: { class: 'cafe', subclass: 'cafe' } }];
    fireEvent.click(pickButton());
    clickMap();
    const first = within(screen.getByRole('menu')).getAllByRole('menuitem')[0];
    expect(first.getAttribute('aria-label')).toBe('Cafe pin, Food and Drink');
    expect(first.querySelector('i')!.className).toBe('pin');
  });

  it('Esc stops picking and closes the list', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    fireEvent.click(pickButton());
    clickMap();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(picking()).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(focused()).toBeUndefined();
  });

  it('I turns picking on and off, but not while typing', () => {
    loaded();
    fireEvent.keyDown(window, { key: 'i' });
    expect(picking()).toBe(true);
    fireEvent.keyDown(window, { key: 'i' });
    expect(picking()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Advanced settings' }));
    fireEvent.click(screen.getAllByRole('tab').find((t) => t.textContent!.startsWith('Land & background'))!);
    const search = screen.getByRole('searchbox', { name: 'Search colours' });
    fireEvent.keyDown(search, { key: 'i' });
    expect(picking()).toBe(false);
  });

  it('I does nothing before the map has loaded', () => {
    render(<App />);
    fireEvent.keyDown(window, { key: 'i' });
    expect(picking()).toBe(false);
  });

  it('a tooltip names what is under the pointer, and counts the rest', async () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    const pane = screen.getByLabelText('Map preview');
    Object.defineProperty(pane, 'clientWidth', { value: 400 });
    Object.defineProperty(pane, 'clientHeight', { value: 500 });
    fireEvent.click(pickButton());
    act(() => FakeMap.last.fire('mousemove', { point: { x: 50, y: 60 } }));
    const tip = await screen.findByTestId('pick-tip');
    expect(tip.textContent).toBe('BuildingBuildings · +1 more');
    expect([tip.style.left, tip.style.top]).toEqual(['66px', '76px']);
    // kept inside the pane near its right edge
    act(() => FakeMap.last.fire('mousemove', { point: { x: 390, y: 60 } }));
    await waitFor(() => expect(screen.getByTestId('pick-tip').style.left).toBe('160px'));
    act(() => FakeMap.last.fire('mouseout'));
    expect(screen.queryByTestId('pick-tip')).toBeNull();
  });

  it('no tooltip while the list is open, or when not picking', async () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    act(() => FakeMap.last.fire('mousemove', { point: { x: 50, y: 60 } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('pick-tip')).toBeNull();
    fireEvent.click(pickButton());
    clickMap();
    act(() => FakeMap.last.fire('mousemove', { point: { x: 50, y: 60 } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('pick-tip')).toBeNull();
  });

  it('Shift-click jumps but keeps picking', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'landcover-park' }, properties: { subclass: 'park' } }];
    fireEvent.click(pickButton());
    act(() => FakeMap.last.fire('click', { point: { x: 10, y: 10 }, originalEvent: { shiftKey: true } }));
    expect(focused()).toMatchObject({ id: 'c3.park' });
    expect(picking()).toBe(true);
    // and from the list
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    clickMap();
    fireEvent.click(within(screen.getByRole('menu')).getAllByRole('menuitem')[1], { shiftKey: true });
    expect(focused()).toMatchObject({ id: 'c4.building-outline' });
    expect(picking()).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('the list closes when the map moves', () => {
    loaded();
    FakeMap.last.rendered = [{ layer: { id: 'building' } }];
    fireEvent.click(pickButton());
    clickMap();
    act(() => FakeMap.last.fire('movestart'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(picking()).toBe(true);
  });

  it('a click outside the map stops picking', () => {
    loaded();
    fireEvent.click(pickButton());
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Tools' }));
    expect(picking()).toBe(false);
  });
});
