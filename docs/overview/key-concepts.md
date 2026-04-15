# Key concepts

Every term used in these docs, defined precisely.

---

## Data and markers

**GlobeMarker** — The core data type. A TypeScript discriminated union with nine variants, one per layer. Every variant has `_kind`, `_lat`, and `_lng` fields. The `_kind` field is the discriminant used in switch statements. See [type system reference](../reference/type-system.md).

**Discriminated union** — A TypeScript pattern where a shared `_kind` string field lets the compiler narrow a union type to a specific variant inside a `switch` or `if` block. Used throughout `GlobeApp.ts` and `EventPopup.ts`.

**Layer** — One of the nine data categories: satellites, earthquakes, wildfires, lightning, volcanoes, aurora, meteors, storms, ISS. Each layer has its own service file, toggle button, poll interval, and visual encoding.

**MapLayers** — A boolean record type `{ satellites: boolean; earthquakes: boolean; ... }` representing which layers are currently active. The source of truth for toggle state lives in `LayerToggle`.

**LayerDefinition** — A static config object per layer (defined in `src/config/layers.ts`) containing the layer key, emoji icon, display label, CSS color, and poll interval in milliseconds.

---

## Rendering

**globe.gl** — The 3D globe rendering library built on top of THREE.js. Provides a declarative API for positioning data onto a globe: `pointsData`, `objectsData`, `ringsData`, `pathsData`. See [globe rendering](../concepts/globe-rendering.md).

**THREE.js (three)** — The underlying 3D rendering engine used by globe.gl. Omni-Eyes imports THREE directly to create custom sphere geometries for the `objectsData` layer. Deduplicated in Vite config to prevent dual-instance conflicts.

**pointsData layer** — A globe.gl render layer that draws cylindrical bars from the globe surface to a given altitude. Used for earthquakes, wildfires, lightning, volcanoes, aurora, meteors, and storms. The cylinder height equals the `alt` value in globe radius units.

**objectsData layer** — A globe.gl render layer that places arbitrary THREE.js objects at a given lat/lng/altitude. Used for satellites and ISS. Unlike `pointsData`, it places a sphere *at* the altitude rather than drawing a cylinder *up to* it.

**ringsData layer** — A globe.gl layer that draws animated expanding rings on the globe surface. Used for earthquake pulses, storm rings, meteor impact rings, and ISS position rings.

**pathsData layer** — A globe.gl layer that draws polylines through 3D space at specified altitudes. Used for the ISS orbital trail.

**GlobePoint** — Internal interface in `GlobeApp.ts` representing a single entry in `pointsData`: `{ _marker, lat, lng, alt, color, radius }`.

**PERFORMANCE_BUDGET** — A cap of 5000 total points across all active `pointsData` layers. Prevents WebGL from being overwhelmed when many layers are active simultaneously.

---

## Orbital mechanics

**TLE (Two-Line Element set)** — A standardised format for describing a satellite's orbit. Two 69-character lines encode the orbital parameters (inclination, eccentricity, mean motion, etc.). TLEs go stale after ~2 weeks.

**SatRec** — The parsed form of a TLE, produced by `satellite.js`'s `twoline2satrec()`. A `SatRec` contains the orbital elements needed to compute position at any point in time.

**Propagation** — The process of computing a satellite's position at a given time from its `SatRec`. Done entirely client-side by `satellite.js`. Propagation for 300 satellites takes ~1ms.

**ECI (Earth-Centred Inertial)** — A coordinate frame fixed to the stars (not rotating with Earth). Satellite positions are first computed in ECI, then converted to geodetic (lat/lng/alt) using GMST.

**GMST (Greenwich Mean Sidereal Time)** — The rotation angle of the Earth relative to the stars at a given moment. Used to rotate ECI coordinates into the Earth's reference frame.

**NORAD ID** — A unique integer assigned by the US Space Force's North American Aerospace Defense Command to every tracked object in Earth orbit. Used to identify satellites and fetch their TLEs.

**Live animation tick** — A 2-second `setInterval` in `main.ts` that calls `propagateSatellitesNow()` and `propagateIssNow()` to re-propagate positions at `new Date()`. This makes satellites and ISS visibly move across the globe.

---

## Networking and caching

**Vite proxy** — A Vite dev-server feature that forwards requests from `/proxy/<name>/...` to a target origin. Used for APIs that don't send CORS headers (NHC, JPL).

**CORS (Cross-Origin Resource Sharing)** — A browser security policy that blocks fetch requests to a different origin unless the server explicitly allows it via `Access-Control-Allow-Origin` headers. APIs without CORS headers require a proxy.

**Two-tier cache** — The caching strategy in `src/utils/cache.ts`. Tier 1: in-memory `Map` (fast, cleared on page reload). Tier 2: `localStorage` (slower, survives reload). See [caching](../concepts/caching.md).

**Cache TTL** — Time-to-live: the number of milliseconds before a cached value is considered stale and re-fetched.

**Poll loop** — The recurring fetch scheduler in `src/utils/poll.ts`. Calls a service function on a fixed interval with exponential backoff on errors and tab-pause when the document is hidden.

---

## UI

**EventPopup** — The click-to-inspect card rendered when the user clicks a marker on the globe. Shows layer-specific fields from the underlying `GlobeMarker`. Dismisses on any outside click.

**LayerToggle** — The panel of nine buttons in the top-left corner. Each button shows the layer icon and label. Active layers glow in their layer color; inactive layers are dimmed. Clicking a button fires `onLayersChanged`.

**Auto-rotate** — globe.gl's `controls().autoRotate` behaviour. The globe rotates slowly when idle and pauses for 5 seconds after any user interaction (pointer or wheel).

---

## Data sources

**USGS** — United States Geological Survey. Provides earthquake data via public GeoJSON feeds. No API key required, CORS-friendly.

**NASA EONET** — NASA Earth Observatory Natural Event Tracker. Provides wildfire and volcano events. No API key required, CORS-friendly.

**NOAA OVATION** — NOAA Space Weather Prediction Center's aurora forecast grid. Provides lat/lng/probability triples for the aurora borealis/australis. CORS-friendly.

**NOAA NHC** — NOAA National Hurricane Center. Provides active tropical storm data. Requires Vite proxy for CORS. Empty response in off-season (November–May Atlantic).

**tle.ivanstanojevic.me** — A public TLE API backed by Celestrak data. CORS-friendly, supports pagination with `page-size=100`. No API key required.

**Open-Meteo** — A free weather API. Used to detect thunderstorm activity at ~50 strategic grid points by checking WMO weather codes 95/96/99. CORS-friendly.

**NASA JPL CNEOS Fireball API** — JPL Center for Near Earth Object Studies. Historical fireball (meteor) events with position, energy, and date. Requires Vite proxy for CORS.

**Saffir-Simpson scale** — A 0–5 category system for tropical cyclone intensity based on maximum sustained wind speed. Category 0 = tropical storm (< 64 knots). Categories 1–5 = hurricane.
