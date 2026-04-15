# Common issues

---

## Satellites appear as tall cylinders or "rays"

**Cause:** globe.gl's `pointsData` renders a cylinder from the surface to the `alt` value. High-altitude satellites (GEO at 35,786 km = `alt: 5.6`) create very tall cylinders that look like rays extending from the globe.

**Fix:** Satellites and ISS must use `objectsData` with THREE.js spheres, not `pointsData`. Verify in `GlobeApp.ts`:
- `markerToPoint()` should NOT have cases for `'satellite'` or `'iss'`
- `flushObjects()` should handle both `satellites` and `iss`
- `flushPoints()` should NOT call `add(this.data.satellites)` or `add(this.data.iss)`

If that doesn't work, check `resolve.dedupe: ['three']` exists in `vite.config.ts`. Without it, `instanceof THREE.Mesh` fails and objects don't render.

---

## Satellites appear to lie on Earth's surface

**Cause:** `objectsData` altitude is set to `0.005` (surface level) instead of `sat.alt / 6371`.

**Fix:** In `GlobeApp.ts`, `flushObjects()`, verify:
```ts
objects.push({ lat: sat._lat, lng: sat._lng, alt: Math.min(sat.alt / 6371, 0.5), ... });
```
The `Math.min(..., 0.5)` cap prevents GEO satellites from floating too far from the globe.

---

## ISS appears as a cylinder instead of a sphere

**Cause:** ISS was accidentally left in `pointsData` (via `markerToPoint` returning a `GlobePoint` for `'iss'`).

**Fix:** Remove the `'iss'` case from `markerToPoint()` and ensure ISS is rendered only via `flushObjects()`. Also remove `add(this.data.iss)` from `flushPoints()`.

---

## Meteors layer shows no data

**Cause 1:** The `/proxy/jpl` proxy rule is missing from `vite.config.ts`.

**Fix:** Add to the `server.proxy` section:
```ts
'/proxy/jpl': {
  target: 'https://ssd-api.jpl.nasa.gov',
  changeOrigin: true,
  rewrite: (path) => path.replace('/proxy/jpl', ''),
},
```

**Cause 2:** The Vite dev server is not running. The proxy only works in dev mode.

**Fix:** Run `npm run dev`.

**Cause 3:** JPL API is temporarily unavailable (rare).

**Fix:** Wait and retry. The poll loop will back off automatically.

---

## Storms layer shows no data

**Cause:** NOAA NHC returns an empty list outside Atlantic hurricane season (June–November). This is expected behaviour.

**If that's not the cause:** Check the `/proxy/nhc` rule in `vite.config.ts`. Verify the target URL is `https://www.nhc.noaa.gov` (not `http://`).

---

## Lightning shows no activity even in tropical regions

**Cause:** The lightning layer uses a fixed grid of ~50 points. Thunderstorm activity at locations not on the grid won't be detected. Additionally, the Open-Meteo model updates hourly — a thunderstorm that developed in the past hour may not appear yet.

**Not a bug.** This is a known limitation of the approach. See [ADR 004](../architecture/adr/004-api-replacement-strategy.md).

---

## Globe renders but no markers appear on any layer

**Cause 1:** WebGL is disabled or unsupported.

**Fix:** Verify WebGL is enabled at [webglreport.com](https://webglreport.com). Try Chrome or Firefox.

**Cause 2:** Console errors from a failed fetch are blocking the render.

**Fix:** Open DevTools → Console. Look for red errors. Common messages:
- `TLE API p1 429` — rate limited by TLE API. Wait 60 seconds.
- `EONET 503` — NASA API down. Poll loop will retry with backoff.
- `Failed to fetch` — network error or CORS issue.

**Cause 3:** `this.globe` is null in `GlobeApp` — globe.gl failed to initialise.

**Fix:** Check for errors in the console immediately on page load. Usually caused by a missing container element or a WebGL context creation failure.

---

## Objects (satellites/ISS) don't appear despite objectsData being set

**Cause:** Two instances of THREE.js are loaded. globe.gl's `instanceof THREE.Mesh` check fails on objects created from the second THREE instance.

**Fix:** Verify `vite.config.ts` has:
```ts
resolve: {
  dedupe: ['three'],
}
```

Restart the Vite dev server after changing this.

---

## Globe is completely black (no Earth texture)

**Cause:** The texture images are loaded from `unpkg.com/three-globe` CDN. If unpkg is blocked or unreachable, the globe renders without textures.

**Fix:** Check network access to `unpkg.com`. In a restricted network environment, download the textures locally and update the URLs in `GlobeApp.init()`:
```ts
.globeImageUrl('/textures/earth-night.jpg')
.bumpImageUrl('/textures/earth-topology.png')
.backgroundImageUrl('/textures/night-sky.png')
```

Place the files in `public/textures/`.

---

## TypeScript error: `Property 'objectsData' does not exist on type`

**Cause:** globe.gl type definitions may lag behind the actual library version. `GlobeApp.ts` uses `type GlobeInstance = any` to work around this.

**Fix:** Ensure the import is:
```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type GlobeInstance = any;
```

This is intentional — globe.gl's TypeScript bindings are incomplete and `any` is the pragmatic solution.

---

## Page crashes or freezes when multiple layers are active

**Cause:** Too many markers in `pointsData`. The aurora layer can produce ~10,000 grid points. Combined with other layers, the total may exceed WebGL limits.

**Fix:** `PERFORMANCE_BUDGET = 5000` in `GlobeApp.ts` caps the point count. If you raised this value during debugging, restore it:
```ts
const PERFORMANCE_BUDGET = 5000;
```

If the issue is with `objectsData` (satellites), check that `MAX_SHOWN = 300` in `satellites.ts` is not raised excessively.
