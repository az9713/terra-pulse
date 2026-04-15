# System design

## High-level architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Browser                                                    │
│                                                             │
│  ┌──────────────┐    ┌─────────────────────────────────┐   │
│  │  LayerToggle │───▶│  main.ts                        │   │
│  │  (UI)        │    │  - poll loop management         │   │
│  └──────────────┘    │  - animation tick (2s)          │   │
│  ┌──────────────┐    │  - layer → service wiring       │   │
│  │  EventPopup  │◀───│                                 │   │
│  │  (UI)        │    └──────────┬──────────────────────┘   │
│  └──────────────┘               │ setData / setLayers       │
│                                 ▼                           │
│                    ┌────────────────────────────┐           │
│                    │  GlobeApp                  │           │
│                    │  (globe/GlobeApp.ts)        │           │
│                    │                            │           │
│                    │  ┌─────────┐ ┌──────────┐ │           │
│                    │  │ points  │ │  rings   │ │           │
│                    │  └─────────┘ └──────────┘ │           │
│                    │  ┌─────────┐ ┌──────────┐ │           │
│                    │  │  paths  │ │ objects  │ │           │
│                    │  └─────────┘ └──────────┘ │           │
│                    └────────────┬───────────────┘           │
│                                 │ WebGL                     │
│                    ┌────────────▼───────────────┐           │
│                    │  globe.gl + THREE.js        │           │
│                    └────────────────────────────┘           │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Services layer (src/services/*.ts)                  │  │
│  │  satellites  earthquakes  wildfires   lightning      │  │
│  │  volcanoes   aurora       meteors     storms  iss    │  │
│  └──────────────────────┬───────────────────────────────┘  │
│                          │                                  │
│  ┌──────────────────────▼───────────────────────────────┐  │
│  │  Utils                                               │  │
│  │  cache.ts (memory + localStorage)                   │  │
│  │  poll.ts  (backoff + tab-pause)                     │  │
│  └──────────────────────────────────────────────────────┘  │
└──────────────────────────┬──────────────────────────────────┘
                           │ fetch() / Vite proxy
┌──────────────────────────▼──────────────────────────────────┐
│  External APIs                                               │
│  USGS  NASA EONET  NOAA OVATION  tle.ivanstanojevic.me       │
│  Open-Meteo  NASA JPL (proxy)  NOAA NHC (proxy)             │
└──────────────────────────────────────────────────────────────┘
```

## Component breakdown

### `index.html`

Thin shell. Four DOM elements: `#globe-container`, `#layer-toggle`, `#event-popup`, `#loading`. All styling inline in a `<style>` block. Loads `src/main.ts` as an ES module.

### `src/main.ts`

Application entry point. Responsibilities:
- Mount `GlobeApp`, `LayerToggle`, `EventPopup`
- Define the `services` map: each key of `MapLayers` → async function that fetches and calls `globe.setData()`
- Manage the `stoppers` map: active poll loop cancellers
- Manage the 2-second animation timer for orbital layers
- Handle `onLayersChanged`: start/stop poll loops, update globe layers, sync animation timer
- Bootstrap default layers on startup

`main.ts` is the only file that knows about both services and `GlobeApp`. All other files are unaware of each other.

### `src/globe/GlobeApp.ts`

The rendering subsystem. Responsibilities:
- Own and configure the globe.gl instance
- Maintain `this.data`: one `GlobeMarker[]` array per layer key
- Maintain `this.layers`: current `MapLayers` state
- Schedule batched re-renders via `requestAnimationFrame`
- Map `GlobeMarker` variants to render primitives via `markerToPoint()` and `flushObjects()`
- Handle click events and delegate to `onMarkerClick` callback
- Manage auto-rotate state

`GlobeApp` never fetches data and never reads DOM state.

### `src/services/*.ts`

Nine independent service modules. Each exports `fetch<Layer>()`. Satellites and ISS additionally export `propagate<Layer>Now()`. Services:
- Check the cache before every fetch
- Handle a single external API (or two, in the case of earthquakes)
- Normalise raw API responses into `GlobeMarker[]`
- Write results to cache

Services do not know about `GlobeApp` or the poll loop.

### `src/ui/LayerToggle.ts`

Renders the toggle panel. Owns `MapLayers` state. Fires `onChange(layers)` on every button click. Uses `LAYER_DEFINITIONS` for button configuration. Full re-render on each state change.

### `src/ui/EventPopup.ts`

Renders the click-to-inspect popup. Receives `(marker, x, y)` from `GlobeApp`'s click handler. Builds HTML via a `card()` helper with per-`_kind` field selection. Dismisses on outside click.

### `src/utils/cache.ts`

Two-tier cache (in-memory Map + localStorage). Three functions: `cacheGet`, `cacheSet`, `cacheClear`. The `omni:` namespace prefix prevents collisions with other apps using the same localStorage origin.

### `src/utils/poll.ts`

Smart polling loop with exponential backoff and tab-pause. Returns a `stop()` function. See [layer system](../concepts/layer-system.md) for lifecycle details.

### `src/config/layers.ts`

Static configuration only. No logic. Exports `LAYER_DEFINITIONS` array and `LAYER_MAP` for O(1) lookup by key.

---

## Data flows

### Enabling a layer (e.g. Earthquakes)

```
User click on EARTHQUAKES button
  → LayerToggle.onClick()
  → this.layers = { ...layers, earthquakes: true }
  → this.onChange(layers) fires
  → main.ts: onLayersChanged(layers)
      → currentLayers = layers
      → syncAnimationTimer(layers)    // no change — earthquakes don't use animation tick
      → globe.setLayers(layers)       // schedules flush → earthquakes become visible
                                       // (but data array is still empty)
      → startPollLoop(services.earthquakes, { intervalMs: 300_000 })
          → immediate tick:
              → fetchEarthquakes()
                  → cacheGet('earthquakes') → null (cold start)
                  → fetch USGS 2.5_day + significant_week in parallel
                  → normalise → EarthquakeMarker[]
                  → cacheSet('earthquakes', markers, 300_000)
                  → return markers
              → globe.setData('earthquakes', markers)
                  → this.data.earthquakes = markers
                  → scheduleFlush()
                      → requestAnimationFrame()
                          → flushPoints() — adds earthquake dots to pointsData
                          → flushRings()  — adds earthquake pulse rings to ringsData
```

### Orbital animation tick (Satellites)

```
setInterval(tickOrbitalAnimation, 2000)
  → tickOrbitalAnimation()
      → document.visibilityState === 'visible' (tab is active)
      → currentLayers.satellites === true
      → propagateSatellitesNow()
          → satRecs.length > 0 (TLEs loaded from earlier poll)
          → propagateNow()
              → for each of 300 SatRecEntry:
                  → propagate(satrec, new Date())  // ~3μs each
                  → eciToGeodetic(position, gstime(now))
                  → push SatelliteMarker to array
              → return SatelliteMarker[300]
      → globe.setData('satellites', markers)
          → scheduleFlush()
              → flushObjects() — updates objectsData with 300 sphere positions
```

### Click on a marker

```
User clicks globe
  → globe.gl fires onObjectClick(dataObj, mouseEvent)
  → GlobeApp: this.onMarkerClick?.(dataObj._marker, ev.clientX, ev.clientY)
  → main.ts: (marker, x, y) => popup.show(marker, x, y)
  → EventPopup.show(marker, x, y)
      → this.buildContent(marker)  // switch on marker._kind → HTML string
      → position popup at (x, y) with edge-nudge logic
      → el.style.display = 'block'
```

---

## Key design decisions

**No backend.** All data fetching happens in the browser. External APIs provide public-domain data with either CORS headers or Vite proxy forwarding. This eliminates server cost and deployment complexity entirely.

**Discriminated union for markers.** A single `GlobeMarker` type that covers all nine layer variants. This allows `GlobeApp`, `EventPopup`, and any future feature to handle all marker types in a single exhaustive switch, with full TypeScript narrowing for each branch.

**Separate objectsData for orbital bodies.** Satellites and ISS use globe.gl's `objectsData` with THREE.js spheres rather than `pointsData` cylinders. This is the only way to render a point *at* a specific altitude without a visual cylinder extending from the surface. See [ADR 003](adr/003-satellite-objectsdata.md).

**Two-phase satellite propagation.** TLE loading (slow, network) is separated from position propagation (fast, local). This enables the 2-second live animation tick without network overhead.

**requestAnimationFrame batching.** `scheduleFlush()` debounces all `setData` / `setLayers` calls into a single re-render per frame. Calling `setData('satellites', ...)` and `setData('earthquakes', ...)` in the same millisecond produces one WebGL update, not two.

---

## Dependencies

| Package | Version | Role |
|---------|---------|------|
| `globe.gl` | ^2.32 | 3D globe rendering, WebGL abstraction |
| `three` | ^0.183 | 3D math and rendering primitives (used directly for objectsData meshes) |
| `satellite.js` | ^5.0 | SGP4/SDP4 TLE propagator |
| `gsap` | ^3.12 | Animation library (imported but not yet used for animations) |
| `vite` | ^5.4 | Dev server, bundler, TypeScript compilation |
| `typescript` | ^5.4 | Type checking |

---

## Scaling characteristics

**What scales well:** Adding new layers follows a clear pattern — one service file, one type, one entry in `LAYER_DEFINITIONS`, three lines in `GlobeApp` (`flushPoints`, `flushRings`, `flushPaths`). The architecture handles arbitrary layer count.

**What doesn't scale:** `objectsData` with many objects. globe.gl re-creates all THREE.js objects on every `objectsData` update. At 300 satellites updating every 2 seconds, this creates 600 mesh objects and destroys 600 old ones per second. For thousands of objects, a custom THREE.js `InstancedMesh` would be needed.

**Performance budget:** The 5000-point cap in `pointsData` is empirically chosen. Aurora can produce ~10,000 grid points — above the budget, they're silently clipped. This prevents framerate collapse when many dense layers are active.
