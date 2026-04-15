# What is Omni-Eyes?

Omni-Eyes is a browser-only, real-time planetary situational-awareness dashboard rendered on a 3D globe.

## The problem it solves

Planetary-scale events — satellite orbits, earthquake swarms, active wildfires, aurora forecasts — are individually available from public APIs but scattered across disconnected government portals. Omni-Eyes aggregates nine data streams onto a single interactive globe so you can see everything happening on Earth and in near-Earth orbit at once, with no account, no API key, and no backend server.

## How it works — the mental model

The app is built on five layers of abstraction:

```
┌─────────────────────────────────────────────┐
│  Browser (index.html + src/main.ts)         │  ← bootstraps everything
├─────────────────────────────────────────────┤
│  UI (LayerToggle + EventPopup)              │  ← toggle buttons, click cards
├─────────────────────────────────────────────┤
│  GlobeApp (globe/GlobeApp.ts)               │  ← globe.gl renderer, 4 render layers
├─────────────────────────────────────────────┤
│  Services (services/*.ts)                   │  ← one fetcher per data source
├─────────────────────────────────────────────┤
│  Utils (cache.ts + poll.ts)                 │  ← caching and poll scheduling
└─────────────────────────────────────────────┘
```

Data flows upward: services fetch from APIs, normalise responses into typed `GlobeMarker` objects, and hand them to `GlobeApp.setData()`. `GlobeApp` merges all active layer arrays and pushes a single update to globe.gl's render engine. The globe renders using WebGL via THREE.js.

## Architecture overview

```
 External APIs
 ┌──────────────────────────────────────────────────────────┐
 │  USGS  NASA EONET  NOAA OVATION  tle.ivanstanojevic.me  │
 │  Open-Meteo  NASA JPL  NOAA NHC                         │
 └───────────────────┬──────────────────────────────────────┘
                     │ fetch() / Vite proxy
 ┌───────────────────▼──────────────────────────────────────┐
 │  Services layer (src/services/*.ts)                      │
 │  ┌────────────┐ ┌──────────────┐ ┌──────────────────┐   │
 │  │satellites  │ │ earthquakes  │ │    wildfires     │   │
 │  │ iss        │ │ volcanoes    │ │    lightning     │   │
 │  │            │ │ aurora       │ │    meteors       │   │
 │  │            │ │ storms       │ │                  │   │
 │  └────────────┘ └──────────────┘ └──────────────────┘   │
 └────────────────────┬─────────────────────────────────────┘
                      │ GlobeMarker[]
 ┌────────────────────▼─────────────────────────────────────┐
 │  GlobeApp (src/globe/GlobeApp.ts)                        │
 │  ┌──────────────┐  ┌───────────┐  ┌──────────────────┐  │
 │  │ pointsData   │  │ ringsData │  │  pathsData       │  │
 │  │ (flat dots)  │  │ (pulses)  │  │  (ISS trail)     │  │
 │  └──────────────┘  └───────────┘  └──────────────────┘  │
 │  ┌──────────────────────────────────────────────────┐    │
 │  │ objectsData (THREE.js spheres — sat + ISS)       │    │
 │  └──────────────────────────────────────────────────┘    │
 └──────────────────────────────────────────────────────────┘
                      │ WebGL
                 3D Globe in Browser
```

## How the pieces fit together — a typical flow

1. The user opens the page. `main.ts` initialises `GlobeApp` and mounts the `LayerToggle` panel.
2. The user clicks **Satellites**. `LayerToggle` fires `onLayersChanged({ satellites: true, ... })`.
3. `main.ts` calls `startPollLoop(services.satellites, { intervalMs: 600_000 })`. The poll loop calls `fetchSatellites()` immediately.
4. `fetchSatellites()` checks the cache. On a cold start it fetches three pages of TLE data from `tle.ivanstanojevic.me`, parses them with `satellite.js`, stores the `SatRec` array in memory and `localStorage`, then calls `propagateNow()` to compute current positions.
5. `globe.setData('satellites', markers)` stores the array and schedules a `requestAnimationFrame` flush.
6. `flushObjects()` pushes 300 THREE.js spheres positioned at each satellite's actual orbital altitude. They appear on the globe as cyan dots floating above the surface.
7. Simultaneously, a 2-second animation timer re-propagates all satellites and ISS at `new Date()`, so the dots drift visibly across the globe in real time.
8. The user clicks a dot. The `onObjectClick` callback fires, `EventPopup.show()` renders a card with the satellite name, NORAD ID, altitude, and coordinates.

## What this is NOT

- **Not a backend service.** There is no server, no database, no authentication. Everything runs in the browser.
- **Not a real-time streaming system.** Data is polled on fixed intervals (30 seconds to 60 minutes depending on layer), not streamed via WebSocket.
- **Not production-hardened.** No error boundaries, no monitoring, no SLOs. It's a visualisation tool.
- **Not mobile-first.** The UI is designed for desktop browsers. Touch rotation works on mobile but the layout is not optimised for small screens.
