# Layer system

The layer system connects the UI toggle buttons to data fetching, rendering, and cleanup — all coordinated through `main.ts`.

## Components

```
LayerToggle (UI)
  │  fires onLayersChanged(MapLayers)
  ▼
main.ts: onLayersChanged()
  ├── updates currentLayers
  ├── calls globe.setLayers(layers)     → triggers re-render
  ├── calls syncAnimationTimer(layers)  → start/stop 2s tick
  └── starts or stops poll loops per layer
        ├── startPollLoop(services[key], { intervalMs: def.pollIntervalMs })
        └── stopper() + globe.setData(key, [])
```

## MapLayers — the source of truth

`MapLayers` is a simple boolean record:

```ts
interface MapLayers {
  satellites: boolean;
  earthquakes: boolean;
  wildfires: boolean;
  lightning: boolean;
  volcanoes: boolean;
  aurora: boolean;
  meteors: boolean;
  storms: boolean;
  iss: boolean;
}
```

`LayerToggle` owns the current `MapLayers` state. It creates a shallow copy on each toggle and fires the callback. Neither `GlobeApp` nor any service modifies `MapLayers` directly.

`DEFAULT_LAYERS` (defined in `src/types.ts`) has only `earthquakes: true` on startup — a safe default that shows activity immediately without overloading the globe.

## LayerDefinition registry

`src/config/layers.ts` exports `LAYER_DEFINITIONS` — a static array that defines every layer's display properties and timing:

```ts
interface LayerDefinition {
  key: keyof MapLayers;   // 'satellites', 'earthquakes', etc.
  icon: string;           // emoji for the toggle button
  label: string;          // display name
  color: string;          // CSS hex color for active state
  pollIntervalMs: number; // base poll interval
}
```

Poll intervals by layer:

| Layer | Poll interval | Rationale |
|-------|--------------|-----------|
| satellites | 10 min | TLE data changes slowly; positions updated via 2s tick |
| earthquakes | 5 min | USGS feed updates ~every 5 min |
| wildfires | 30 min | EONET updates hourly |
| lightning | 30 s | Weather changes quickly; Open-Meteo updates ~hourly |
| volcanoes | 60 min | Volcanic activity changes slowly |
| aurora | 30 min | NOAA OVATION updates every 30 min |
| meteors | 60 min | Historical data; no new events expected within an hour |
| storms | 10 min | NHC updates every 6 hours but we poll aggressively to catch updates |
| iss | 10 min | TLE fetch; position updated via 2s tick |

## Poll loop lifecycle

`startPollLoop(fn, options)` returns a `stop()` function. The stopper is stored in the `stoppers` map in `main.ts`. When a layer is disabled:

```ts
stoppers[key]?.();          // stop the poll loop
delete stoppers[key];        // remove the stopper
globe.setData(key, []);     // clear markers from the globe
```

The poll loop itself (`src/utils/poll.ts`):
- Fires `fn()` immediately on start (first tick ignores visibility state)
- Schedules next tick `intervalMs` after success
- On error: backs off exponentially (2× per failure, max 4× base)
- On tab hidden: skips tick, reschedules at normal interval
- On tab re-focus: fires immediately with a 150ms stagger

The 150ms stagger on re-focus prevents a "thundering herd" if all active layers try to fetch simultaneously when the user returns to the tab.

## Visual state — LayerToggle rendering

`LayerToggle` re-renders entirely on each toggle click (full `innerHTML` replacement). This is simple and correct for nine buttons.

Active button style:
```
background: rgba(R, G, B, 0.15)   // layer color at 15% opacity
border: 1px solid {layerColor}
color: {layerColor}
font-weight: 600
```

Inactive button style:
```
background: rgba(0,0,0,0.4)
border: 1px solid rgba(255,255,255,0.1)
color: rgba(255,255,255,0.35)
```

Hover (inactive): brightens border and text but keeps dark background.

The `hexToRgb()` helper converts `#rrggbb` to `r,g,b` string for use in CSS `rgba()`.

## Layer rendering in GlobeApp

`GlobeApp.setLayers(layers)` stores the new state and schedules a flush. `flushPoints()` checks each layer flag:

```ts
if (this.layers.earthquakes) add(this.data.earthquakes);
if (this.layers.wildfires)   add(this.data.wildfires);
// ... etc
```

Disabling a layer causes `flushPoints()` to omit its markers from the next `pointsData` call — the markers disappear from the globe immediately without clearing `this.data[key]`. The data stays in memory until `globe.setData(key, [])` is explicitly called (which happens when the poll loop is stopped).

This means re-enabling a layer shows the last-fetched data instantly while the new poll fetch runs in the background.
