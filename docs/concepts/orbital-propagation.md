# Orbital propagation

Satellites and ISS have their positions computed entirely client-side using TLE data and the `satellite.js` library — no API call needed for live movement.

## What is TLE propagation?

A TLE (Two-Line Element set) encodes a satellite's orbital parameters at a specific moment called the *epoch*. Given a TLE and a target time, an SGP4/SDP4 propagator computes where the satellite will be at that time.

`satellite.js` implements the SGP4 propagator — the same algorithm used by the US Space Force. It runs in ~3 microseconds per satellite, making real-time propagation of hundreds of satellites practical in a browser.

## The two-phase design

Satellite position computation is split into two phases to balance network efficiency against animation smoothness:

**Phase 1 — TLE loading (async, cached 10 min)**

```
fetchSatellites() / fetchIss()
  → check cache
  → if miss: fetch TLE data from tle.ivanstanojevic.me
  → parse TLEs with twoline2satrec()
  → store SatRec array in cache
  → run initial propagation
  → return markers
```

This runs at most once every 10 minutes. Fetching 300 TLEs takes ~3 network requests and ~100ms.

**Phase 2 — Live propagation (sync, every 2 seconds)**

```
propagateSatellitesNow() / propagateIssNow()
  → use cached SatRec array (no network)
  → call propagate(satrec, new Date()) for each satellite
  → convert ECI position to geodetic
  → return updated GlobeMarker[]
```

This is pure computation. For 300 satellites it takes ~1ms. It runs on a `setInterval` in `main.ts` and updates the globe every 2 seconds.

## Coordinate transformations

Satellite positions emerge from the propagator in ECI (Earth-Centred Inertial) coordinates — a Cartesian frame fixed to the stars, not rotating with Earth.

Converting ECI → geodetic (lat/lng/alt) requires two steps:

```
propagate(satrec, date)
  → returns { position: { x, y, z }, velocity: { x, y, z } }  // ECI km

gstime(date)
  → returns GMST angle (radians)

eciToGeodetic(position, gmst)
  → returns { latitude, longitude, height }  // radians, radians, km

degreesLat(geo.latitude)   → decimal degrees latitude
degreesLong(geo.longitude) → decimal degrees longitude
geo.height                  → altitude in km above WGS84 ellipsoid
```

GMST (Greenwich Mean Sidereal Time) is the angle between the Greenwich meridian and the vernal equinox direction. It changes continuously as Earth rotates (~360° per sidereal day = 23h 56m 4s). Without it, the ECI-to-geodetic conversion would place satellites at wrong longitudes.

## ISS trail computation

For ISS, `computeIss()` computes both the current position and 15 past positions:

```ts
const now = new Date();
const trail: [lng, lat, altKm][] = [];

// Current position (head of trail)
trail.push([lng, lat, alt]);

// Past positions at 1-minute intervals
for (let t = 1; t <= 15; t++) {
  const past = new Date(now.getTime() - t * 60_000);
  const ppv = propagate(satrec, past);
  trail.push([degreesLong(...), degreesLat(...), geo.height]);
}
```

The trail is then passed to `pathsData` in `GlobeApp`, which renders it as a dashed arc above the globe surface. The arc fades from transparent (15 minutes ago) to `rgba(255,255,255,0.9)` at the ISS's current position.

## Why do satellites move visibly?

ISS orbital velocity is ~7.7 km/s. In 2 seconds it moves ~15.4 km — visibly perceptible on a globe at normal zoom. LEO satellites (200–2000 km altitude) move at 6–8 km/s. MEO and GEO satellites move much slower relative to the Earth's surface (GEO is ~3 km/s but appears nearly stationary since it matches Earth's rotation).

## TLE staleness

TLEs are valid for roughly 2 weeks from their epoch. After that, atmospheric drag and solar pressure accumulate errors. The 10-minute cache TTL ensures TLEs are refreshed well within the validity window during active use. The `tle.ivanstanojevic.me` API itself updates its TLEs from Celestrak daily.

If propagation returns `boolean` instead of a position object (satellite.js signals failure this way), the satellite is silently skipped:

```ts
if (!pv?.position || typeof pv.position === 'boolean') continue;
```

## Animation timer lifecycle

The 2-second animation timer only runs when at least one orbital layer (satellites or ISS) is active:

```ts
// In main.ts
function syncAnimationTimer(layers: MapLayers): void {
  const needsAnim = layers.satellites || layers.iss;
  if (needsAnim && animationTimer === null) {
    animationTimer = setInterval(tickOrbitalAnimation, 2000);
  } else if (!needsAnim && animationTimer !== null) {
    clearInterval(animationTimer);
    animationTimer = null;
  }
}
```

`tickOrbitalAnimation` skips when the tab is hidden (`document.visibilityState === 'hidden'`), preventing wasted CPU in background tabs.
