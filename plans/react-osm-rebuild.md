# Plan: rebuild MapStyleLab in React + TypeScript on a real OpenStreetMap map

Status: phases 0–5 done on branch `react-rebuild` (2026-12-03). Next: phase 6 (tests + polish).

## Goal

The same editor as the Flutter app today (desktop layout, Pins and Colors cards, advanced mode, ruler, XML import/export), but:

- written in **React + TypeScript**, and
- previewing colour and pin edits live on a **real OpenStreetMap map** instead of the hand-drawn mock town.

Same site: https://thenuvostudio.github.io/MapStyleLab/.

## Stack (recommended)

| Need | Choice | Why |
|---|---|---|
| Build | Vite | Fast, simple static output for GitHub Pages |
| UI | React 19 + TypeScript (strict) | Agreed earlier |
| State | Zustand | Small and close to today's two ChangeNotifiers (StyleController, PinController) |
| Map | MapLibre GL JS 6, used directly through a small React component (`ui/MapPane.tsx`) | Free, open source, and it can recolour every map layer at runtime. `react-map-gl` turned out unnecessary for one map |
| Map data | **OpenFreeMap** vector tiles (OpenMapTiles schema) | Real OSM data, free, no API key, no sign-up |
| Styling | CSS modules + CSS variables carried over from `lib/theme/tokens.dart` | No framework needed. The mockup's CSS already exists |
| Tests | Vitest + React Testing Library; Playwright for a few end-to-end checks | Replaces `flutter test` |
| Deploy | Same GitHub Pages workflow, using `npm ci && npm run build` | One file change |

### Why not the standard OSM tiles (tile.openstreetmap.org)?

They are finished PNG pictures, so their colours can't be changed. Their usage policy also rules out apps like this one. Vector tiles carry the raw roads, water, buildings and POIs, and MapLibre paints them with our colours. The map must still show the credit "© OpenStreetMap contributors" (and OpenFreeMap / OpenMapTiles).

## Architecture

```
src/
  data/        categories.ts (17 categories, ~160 colours), pins.ts (10 categories, 36 types)
  io/          styleXml.ts (same osmEditor.c<num>.<key> format), fileService.ts
  state/       styleStore.ts, pinStore.ts
  map/         baseStyle.json (OpenFreeMap "liberty" or "positron" as the start)
               colorLayers.ts   colour id -> [{layer, paint property}]
               pinLayers.ts     pin type -> poi filter + zoom rules
               applyStyle.ts    store -> map.setPaintProperty / setFilter
  ui/          DesktopEditor, SplitBar, MapPane, LevelControl, Cylinder,
               PinsCard, ColorsCard, ColorRow, ColorPicker, Ruler, ToolsDialog
  App.tsx
```

How it works: the stores hold the colours and pin settings. `applyStyle.ts` subscribes to them and only changes the map layers that changed (`setPaintProperty`, `setFilter`, `setLayerZoomRange`). It never reloads the whole style, so edits show instantly.

## The hard part: matching ~160 OsmAnd colours to map layers

**Done (phase 3):** instead of recolouring liberty's layers, the app generates its own style (`map/mapLayers.ts`, `map/buildStyle.ts`) from the OpenMapTiles data, with one layer (or `match` case) per colour. 107 of 159 colours are drawn; the other 52 are in `map/notShown.ts` with a reason (mostly data OpenMapTiles doesn't carry: building types, subway line numbers, parking areas, lighting, smoothness, hiking difficulty). Road fills switch to their Low zoom colours below zoom 13. Category 17 colours (route, GPX, markers) show on a sample route around downtown Vancouver.

Original notes:

The OpenMapTiles data is coarser than OsmAnd's rendering rules, so the mapping is a hand-made table, `colorLayers.ts`:

```ts
'c8.motorway':  [{ layer: 'highway-motorway', prop: 'line-color' }],
'c9.motorway':  [{ layer: 'highway-motorway-casing', prop: 'line-color' }],
'c2.water':     [{ layer: 'water', prop: 'fill-color' }, { layer: 'waterway', prop: 'line-color' }],
```

- **Low zoom variants (category 8):** a zoom expression on the same layer: `['step', ['zoom'], lowZoomHex, 12, standardHex]`.
- **Colours without a matching feature** (some category 16/17 overlays, e.g. route and navigation overlays): drawn on our own GeoJSON demo layer (a sample route and markers), or listed as "not shown on the map" in the UI.
- **Done when:** a test checks that every colour id is either in the table or on the "not shown" list, so none is silently ignored.

Expect this to be about half of the whole effort.

## Pins on the real map

- OpenMapTiles `poi` layer → `class`/`subclass` matches most OSM tags (restaurant, cafe, supermarket, hotel, museum, castle…).
- One symbol layer per pin category, filtered by subclass. Each type's visibility is `on && zoom >= pinZoom`, and its name shows from `nameZoom`, all as expressions in one filter, so changing settings is one `setFilter` call.
- Gaps: traffic signals, crossings, speed cameras and disabled parking spaces are not in the `poi` layer. Show them as unavailable on the real map (greyed out, with a tooltip) for now.
- Icons: a small sprite we generate (circle with the initial, like today) so pins follow the category colours.
- "My markers": a GeoJSON source the user can add to by clicking the map (stretch goal).

**Done (phase 5):** `map/pinLayers.ts` has one symbol layer per pin category over the `poi` layer, matched by `subclass`. Each layer's filter holds `zoom >= pinZoom` per shown type, and its `text-field` is a zoom `step` built from the name zooms. A pin edit is one `setFilter` / `setLayoutProperty` per layer. Icons (`map/pinIcons.ts`) are canvas-drawn discs in the category colour with the type's initial, redrawn with `updateImage` when that colour changes. 30 of 36 types are on the map, including castle and camp site (in the data, though not around Vancouver). Traffic lights, crossings, speed cameras, disabled parking spaces, fountains and memorials aren't in OpenMapTiles: they're greyed out with a tooltip but stay editable and saved. POIs no pin type covers (schools, clothing shops…) keep liberty-style labels. My markers (the two sample markers, now named) follow their toggle and zoom. Click-to-add markers is still a stretch goal.

## UI port

The source of truth is `preview/desktop-layout-mockup.html` plus today's Flutter behaviour:

- Split view 40/60, a draggable 8px bar (clamped 25–75%).
- Map pane: semi-transparent title, see-through zoom control at the middle of the left edge with the "Adjust map zoom level" tooltip, mouse-wheel zoom (MapLibre does this built in).
- Rotating cards: **CSS 3D** (`perspective` + `rotateY` on a ring of faces, 36° step, slight scale-down mid-turn). Much simpler than the Flutter snapshot cylinder (530 lines today).
- Ruler at the bottom right: wheel and drag move between cards, styled as now.
- Basic/advanced toggle; Basic Pins, Advanced Pins (group by category or zoom, eye button, animated collapse), Basic Colors (13), Advanced Colors (search plus 17 sections), the hex code opens the colour picker.
- Tools dialog: import, export. (Done in phase 4 as Import XML / Save XML, like the Flutter app; no reset yet.)
- Added in phase 4: a Standard / Low zoom switch inside Roads (fill) on the advanced Colors card (the Flutter advanced card had no way to edit low-zoom colours), and arrow keys on the ruler.

**Mobile:** not in the first version (desktop only, as now). The layout should still not break on a narrow window.

## Phases

| # | Phase | Done when | Estimate (with Claude) |
|---|---|---|---|
| 0 | Set up: Vite app in `webapp/` on a `react-rebuild` branch, lint, Vitest, CI build | `npm run build` passes in CI | ½ day |
| 1 | Data + XML: port `categories`, `pins`, `style_xml` and their tests; add pin save/load to XML; import/export | XML tests pass, colours and pins round-trip, Flutter-era files still open | 1 day |
| 2 | Map: MapLibre + OpenFreeMap, zoom control, wheel zoom, split bar | Real map on the left, resizable | 1 day |
| 3 | Colour mapping table + `applyStyle` | Every colour edit visibly changes the map, or is on the "not shown" list | 3–5 days |
| 4 | Cards, cylinder, ruler, advanced mode | Feature parity with today's desktop UI | 3–4 days |
| 5 | Pins on the real map | Toggles and zoom steps change visible POIs | 2 days |
| 6 | Tests + polish: port the desktop tests, Playwright smoke test, accessibility | Tests green, no console errors | 1–2 days |
| 7 | Switch: deploy the React build to Pages, remove Flutter (separate PR) | Live site runs React | ½ day |

**Total: about 2–3 weeks of focused work with Claude** (4–6 weeks solo). The Flutter app stays live until phase 7.

## Risks

- **Mapping quality:** some OsmAnd colours have no clean match. Mitigation: the "not shown" list, plus the demo GeoJSON layer.
- **Free tile service uptime/limits:** OpenFreeMap has no SLA. Mitigation: later, self-host a PMTiles extract of one region on GitHub Pages or R2 (one file, no server).
- **XML compatibility:** keep the exact constant names so files from the Flutter version still open. Test it with real exported files.
- **Font/glyph loading** for labels comes from the tile provider. Same mitigation as uptime.

## Decisions (2026-12-03)

1. **Default location:** Vancouver, BC (centre about 49.2827, -123.1207, zoom 13).
2. **Mock-town fallback:** dropped. The React app only uses the real map. If tiles can't load, the map pane shows a short message and the editor still works. The Flutter map code (`lib/widgets/previews/`) is not ported.
3. **Pins saved in XML:** yes. Each pin type is stored as `<renderingConstant name="osmEditor.pin.<tag>" value="on|off,<pinZoom>,<nameZoom|none>"/>` next to the colours. Import and export in the Tools dialog read and write colours **and** pins; older files with no pin entries load with the default pins. This goes in phase 1 (format + tests) and phase 5 (wiring to the map).
4. **App name:** "MapStyleLab" (page title, app title, file name `mapstylelab.render.xml`).
