# Plan: pick a land or road type from the map

Status: done (2026-12-04), all four phases: `pickTargets` (halos listed last), the pick store, the editor jump with row flash, and the map tool (`src/ui/MapPicker.tsx`: eyedropper button, `I`, hover tooltip, click, list of choices, Shift-click to keep picking, Esc). The "Later" ideas below are not built.

## Goal

An eyedropper-style **Pick from map** tool. The user turns it on, points at something on the map (a park, a motorway, a building, a café pin) and clicks. The editor then jumps to that thing's settings: the right card, the right category opened, and the exact colour row (or pin type) highlighted, ready to edit.

It answers "which of the 100+ colours is this?" without searching or guessing.

## Why this is cheap here

Every map layer already says which editor colours drive it. `mapLayers` ([src/map/mapLayers.ts](../src/map/mapLayers.ts)) gives each layer a `colors` binding (`'fill-color' → 'c3.park'`). For POI labels it's a `match` on a feature property ([src/map/colorBindings.ts](../src/map/colorBindings.ts)). Pin layers are `pin-<category>` and match POIs by `subclass` ([src/map/pinLayers.ts](../src/map/pinLayers.ts)).

So identifying a feature works like this, with no new data:

1. Call `map.queryRenderedFeatures` on a small box (about 8 px) around the pointer. It returns the features under it, top-most first.
2. Each feature's `layer.id` leads to its `StyledLayer`, then to its colour bindings.
3. A `match` binding is resolved by reading `feature.properties[binding.property]`.
4. If nothing is hit, the result is `c1.land` (the background).

## User flow

1. **Turn it on.** A new eyedropper button sits in the map's zoom control ([LevelControl.tsx](../src/ui/LevelControl.tsx)), with the shortcut `I`. The cursor becomes a crosshair, and a small hint says "Click the map to find its colour · Esc to stop".
2. **Hover.** A tooltip by the cursor shows what's under it: swatch, name and category, e.g. ● *Motorway · Roads*. The tooltip updates at most once per animation frame.
3. **Click.**
   - **One target:** the editor goes straight to it.
   - **Several targets** (e.g. a road label over a road casing over a park): a small list opens at the click point, top-most first. The user picks one. Esc or a click elsewhere closes it.
4. **Jump.**
   - Advanced settings turn on, if they were off.
   - The ruler moves to that category, using the existing glide-and-open in [scrollToGroup.ts](../src/ui/editor/scrollToGroup.ts).
   - The row scrolls into view and flashes about twice.
   - The picker does **not** open on its own. One more click on the swatch opens it, which keeps an accidental pick harmless.
5. **Pick mode ends** after a pick (one shot, like an eyedropper). Shift-click keeps it on, for checking several things in a row.

### Details that make it right

- **Low zoom road colours.** Below z13, road fills use the *Low zoom* variant (`LOW_ZOOM_BELOW`). If the pick happens below z13 on a category with variants, also switch that category's Standard / Low zoom switch to *Low zoom*, so the highlighted row is the colour actually seen.
- **Night.** No extra work. Rows already show the colour the Day/Night switch says.
- **Casing vs fill.** Clicking a road's edge hits the casing layer. Both appear in the list (*Motorway* and *Motorway casing*), so it's clear which one is which.
- **Pins.** A hit on `pin-<category>` targets the Pins card, that category, and the pin type whose subclass matches. Its row is highlighted like a colour row. The "My markers" circle layer targets `c17.marker`.
- **Colours the map can't show** never come up, because they have no layer.

## Code changes

| File | Change |
|---|---|
| `src/map/pickTargets.ts` (new) | `pickTargets(features): PickTarget[]` turns rendered features into targets, removing duplicates and keeping top-most order. A target is `{ kind: 'color', num, key, label, categoryTitle }` or `{ kind: 'pin', category, typeId, label }`. Builds a `layerId → StyledLayer` lookup once from `mapLayers`, plus the reverse of `pinSubclass`. Pure, so easy to test. |
| `src/state/styleStore.ts` | Small UI slice: `picking: boolean`, `setPicking()`, and `focusRequest: { target, at: number } | null` with `requestFocus(target)`. The `at` stamp lets picking the same thing twice still trigger a jump. (This could be a separate tiny `uiStore.ts` instead, if the style store should stay about the style only.) |
| `src/ui/MapPicker.tsx` (new) | While `picking` is on: crosshair, hover tooltip, click handler, and the list for several targets. Listens to map `mousemove` / `click`, and to `keydown` for Esc. Mounted by `MapPane`, which passes it the map. |
| `src/ui/MapPane.tsx` | Mount `MapPicker`. Turn off map double-click zoom while picking. Disable the tool when the map failed to load. |
| `src/ui/LevelControl.tsx` | Eyedropper button (`aria-pressed`, tooltip "Pick from map (I)"). |
| `src/ui/editor/EditSide.tsx` | Subscribe to `focusRequest`. Turn Advanced on, then work out the stop index (pin category or colour category) and call `goStop`. Pass the row to highlight down to the card. |
| `src/ui/editor/ColorsCard.tsx`, `PinsCard.tsx` | New `highlight` prop. After the group opens (the `onArrive` callback), scroll the row into view and add a `flash` class. If the search box would hide the row, clear it. |
| `src/ui/editor/ColorRow.tsx` (and the pin row) | Accept `highlighted` and set `data-highlight`. |
| `src/ui/icons.tsx`, `editor.css`, `index.css` | Eyedropper icon, crosshair cursor, tooltip and list styles in the dark-glass look, and the row flash keyframes (respecting `prefers-reduced-motion`). |

## Tests

- **`pickTargets`**, unit test with hand-made features:
  - a fill layer gives its colour;
  - a POI label `match` gives the colour for its class, and the fallback for an unknown class;
  - a pin layer gives the pin type;
  - duplicates collapse;
  - order is kept;
  - an empty hit gives Land.
- **Low zoom rule:** a road picked at z12 sets that category to Low zoom; one picked at z14 doesn't.
- **Editor test:** `requestFocus({ kind: 'color', num: 8, key: 'motorway' })` turns Advanced on, puts the ruler on *Roads*, opens it, and marks `color-8.motorway` as highlighted. The same for a pin target.
- **MapPicker test:** add `queryRenderedFeatures` and event firing to `FakeMap` ([src/test/fakeMap.ts](../src/test/fakeMap.ts)). Check that a click with one hit requests focus, a click with two hits shows the list, and Esc stops picking.
- **Manual check in the browser:** pick a park, a motorway (above and below z13), a building, a water label and a café pin.

## Phases

1. `pickTargets` and its tests.
2. Store slice, plus the EditSide / card jump and highlight (testable without the map).
3. MapPicker: button, crosshair, click, list.
4. Hover tooltip, Shift-click to keep picking, keyboard shortcut, polish.

## Later (not in this plan)

- **Reverse direction:** hovering a colour row briefly highlights where that colour appears on the map, by pulsing its layers.
- A "sample exact pixel colour" mode. It isn't needed, because the layer tells us the colour id, which is more accurate than reading pixels.
