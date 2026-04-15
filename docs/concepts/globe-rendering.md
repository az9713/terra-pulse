# Globe rendering

`GlobeApp` is the single class responsible for all 3D rendering. It wraps globe.gl and exposes a simple `setData` / `setLayers` API to the rest of the application.

## What it is

`GlobeApp` (`src/globe/GlobeApp.ts`) owns the globe.gl instance, initialises its four render layers, and re-renders whenever data or layer state changes. The rest of the app never touches globe.gl directly.

## Why it exists as its own subsystem

globe.gl has a complex, stateful API. Isolating it behind `GlobeApp` means service code only deals with typed `GlobeMarker` arrays — it never needs to know how those markers are rendered. `GlobeApp` handles the mapping from domain objects to render primitives, performance budgets, and the scheduling of redraws.

## Initialisation

`GlobeApp.init(container, onMarkerClick)` sets up the globe in a single chained call. The key steps:

1. Create a globe.gl instance mounted to the container element.
2. Set the Earth texture (`earth-night.jpg`), bump map (`earth-topology.png`), and star field background (`night-sky.png`). All served from `unpkg.com/three-globe`.
3. Set atmosphere color and altitude.
4. Configure all four render layers with empty initial data.
5. Enable auto-rotate at 0.3 degrees/second.
6. Attach a `ResizeObserver` to keep the globe sized to its container.
7. Register `pointerdown` and `wheel` listeners that pause rotation and resume after 5 seconds of inactivity.

## The four render layers

globe.gl composes multiple independent render layers. Omni-Eyes uses all four:

### 1. pointsData — flat surface dots

```
.pointsData([])
.pointLat('lat')
.pointLng('lng')
.pointAltitude('alt')    // globe radius units (0 = surface, 1 = one radius above)
.pointColor('color')
.pointRadius('radius')   // in degrees of arc
.pointsMerge(false)
```

**Used for:** earthquakes, wildfires, lightning, volcanoes, aurora, meteors, storms.

**Rendering:** globe.gl draws a WebGL cylinder from the globe surface to the `alt` position. At `alt: 0.005`, the cylinder is nearly flat — it looks like a disc. All surface-layer markers use `alt: 0.005` for this reason.

**Internal type:** `GlobePoint` with `{ _marker, lat, lng, alt, color, radius }`. The `_marker` back-reference is used in the click handler to recover the original `GlobeMarker`.

**Performance budget:** If total points across all active layers exceed `PERFORMANCE_BUDGET` (5000), the array is sliced to that length. Satellites and ISS are excluded from this layer entirely.

**Color encoding by layer:**

| Layer | Color logic |
|-------|------------|
| Earthquake | Magnitude scale: M<4 `#ff8c00`, M4+ `#ffbb00`, M5+ `#ff8800`, M6+ `#ff4400`, M7+ `#ff0000` |
| Wildfire | `rgba(255, max(0, 80 - frp/5), 0, 0.85)` — more FRP = more red, less green |
| Lightning | Fixed `#ffe000` (yellow) |
| Volcano | Fixed `#ff2200` (red) |
| Aurora | `rgba(0, 255, 136, min(1, probability/10))` — opacity scales with probability |
| Meteor | Fixed `#ff44ff` (magenta) |
| Storm | Saffir-Simpson index into `['#aaaaff','#ffaa00','#ff6600','#ff3300','#cc0000','#880000']` |

**Radius encoding by layer:**

| Layer | Radius logic |
|-------|-------------|
| Earthquake | `max(0.4, magnitude × 0.4)` |
| Wildfire | `max(0.3, min(1.0, frp / 100))` |
| Storm | `0.5 + category × 0.2` |
| Meteor | `max(0.8, min(1.8, magnitude / 8))` |
| Others | Fixed per layer |

### 2. objectsData — 3D spheres at orbital altitude

```
.objectsData([])
.objectLat('lat')
.objectLng('lng')
.objectAltitude('alt')             // globe radius units
.objectThreeObject(d => mesh)      // returns a THREE.Mesh per object
.onObjectClick((obj, ev) => ...)
```

**Used for:** satellites and ISS.

**Why not pointsData?** `pointsData` draws a cylinder from the globe surface to `alt`. For satellites at 400–36,000 km, this creates tall columns that look like rays or bars. `objectsData` places a THREE.js object *at* the altitude position with no cylinder below it. See [ADR 003](../architecture/adr/003-satellite-objectsdata.md).

**Sphere geometry:** Satellites use `SphereGeometry(0.45, 8, 8)` (cyan `#00d4ff`). ISS uses `SphereGeometry(0.7, 16, 16)` (magenta `#ff66ff`, emissive `#661133`). Geometries and materials are created once in `init()` and reused across all instances (shared materials).

**Altitude cap:** Satellite `alt` is capped at `min(sat.alt / 6371, 0.5)`. Without the cap, GEO satellites at 35,786 km (5.6× earth radius) would float too far from the globe to be visible in a normal view.

**ISS distinction:** `objectThreeObject` receives the raw data object and checks `d._kind === 'iss'` to return the larger, emissive ISS mesh rather than a satellite mesh.

### 3. ringsData — animated pulsing rings

```
.ringsData([])
.ringLat('lat')
.ringLng('lng')
.ringColor('color')        // function (t: number) => cssColor, t goes 0→1 as ring expands
.ringMaxRadius('radius')   // in arc degrees
.ringPropagationSpeed(2)   // degrees per second
.ringRepeatPeriod(1000)    // ms between ring repetitions
```

**Used for:** earthquakes, storms, meteors, ISS.

**Purpose:** Pulses draw attention to active events and convey intensity. A M7 earthquake has a much larger ring than a M2.5.

**Color functions:** The ring color is a function of `t` (0 = just spawned, 1 = fully expanded) so rings fade as they grow — creating a ripple effect.

| Layer | Ring color | Max radius |
|-------|-----------|-----------|
| Earthquake | `rgba(255,140,0, (1-t)×0.8)` — orange fade | `max(1, magnitude × 1.5)` |
| Storm | `rgba(170,136,255, (1-t)×0.6)` — purple fade | 3 |
| Meteor | `rgba(255,68,255, (1-t)×0.7)` — magenta fade | 2 |
| ISS | `rgba(255,102,255, (1-t)×0.9)` — pink fade | 4 |

### 4. pathsData — 3D polylines at altitude

```
.pathsData([])
.pathPoints('coords')                       // array of points on the path
.pathPointLat(p => p[1])
.pathPointLng(p => p[0])
.pathPointAlt(p => (p[2] ?? 0) / 6371)     // km → globe radius units
.pathColor('color')                         // array gradient or single color
.pathStroke(0.4)
.pathDashLength(0.4)
.pathDashGap(0.2)
.pathDashAnimateTime(3000)
```

**Used for:** ISS orbital trail only.

**ISS trail construction:** `iss.ts` computes 15 past-minute positions at 1-minute intervals, each as `[lng, lat, altKm]`. The trail runs from the current position backward 15 minutes. Globe.gl interpolates the path as a dashed arc above the globe surface, fading from transparent (oldest) to `rgba(255,255,255,0.9)` (newest).

**Why not satellite trails?** Satellite orbital paths rendered as `pathsData` create a severe visual artifact: globe.gl renders the full path including the arc behind the globe, which appears as a wedge or fan radiating outward from the visible face. ISS has a short 15-minute trail that doesn't span enough of the orbit to cause this. See [ADR 003](../architecture/adr/003-satellite-objectsdata.md).

## The flush cycle

All four layers are updated in a single `requestAnimationFrame` callback, preventing partial updates:

```
setData() or setLayers()
  → scheduleFlush()         if no flush is already pending
      → requestAnimationFrame()
          → flushPoints()   update pointsData
          → flushRings()    update ringsData
          → flushPaths()    update pathsData
          → flushObjects()  update objectsData
```

`scheduleFlush()` is debounced — calling `setData` ten times in one frame results in exactly one flush.

## Auto-rotate and interaction

- On idle: `controls().autoRotate = true`, speed 0.3.
- On `pointerdown` or `wheel`: rotation pauses immediately (`autoRotate = false`).
- After 5 seconds of inactivity: rotation resumes.
- The idle timer is reset on every interaction event, so continuous scrolling never re-enables rotation mid-scroll.

## Common gotchas

- **`pointsData` cylinder artifact:** Any non-zero `alt` renders a cylinder. Use `alt: 0.005` for surface-level markers to make them look like flat dots.
- **THREE.js dual instance:** globe.gl bundles its own THREE.js copy. Without `resolve.dedupe: ['three']` in `vite.config.ts`, there are two incompatible THREE instances and `objectsData` meshes fail to render. See [ADR 003](../architecture/adr/003-satellite-objectsdata.md).
- **objectThreeObject re-creation:** globe.gl calls `objectThreeObject` once per object per `objectsData` update. Creating `new THREE.SphereGeometry()` inside the function per call is expensive. Geometries and materials are created once at init time and reused.
