# Data layers

Nine layers, one service file each. Every layer follows the same contract: fetch → normalise → return `GlobeMarker[]`.

---

## Layer contract

Every service exports an async `fetch<Layer>()` function:

```ts
export async function fetchEarthquakes(): Promise<EarthquakeMarker[]>
```

The function:
1. Checks the cache. Returns immediately if a valid entry exists.
2. Fetches from the external API (with a 10–15s timeout).
3. Normalises the raw response into typed marker objects.
4. Writes to cache and returns.

Satellites and ISS additionally export a synchronous `propagate<Layer>Now()` function for the live animation tick. See [orbital propagation](orbital-propagation.md).

---

## 1. Satellites

**File:** `src/services/satellites.ts`  
**Type:** `SatelliteMarker`  
**Visual:** Cyan sphere (`#00d4ff`, radius 0.45) at actual orbital altitude, capped at 0.5 earth radii  
**Poll interval:** 10 minutes (TLE fetch); position updates every 2 seconds (animation tick)  
**Cache TTL:** 10 minutes

**API:** `tle.ivanstanojevic.me/api/tle/?page-size=100`  
Three pages are fetched in parallel (pages 1, 2, 3 = 300 satellites). Each page returns up to 100 TLE entries.

**Data flow:**
1. `loadTLEs()` checks the `satellites-tle` cache key. On miss, fetches three pages concurrently with `Promise.all`.
2. Each TLE entry is parsed with `twoline2satrec(line1, line2)`. Invalid TLEs are silently skipped.
3. The resulting `SatRecEntry[]` array is cached. This is the expensive step — it only runs once per 10 minutes.
4. `propagateNow()` iterates the `satRecs` array, calling `propagate(satrec, new Date())` for each. Positions are converted from ECI to geodetic with `eciToGeodetic` + `gstime`.
5. Maximum 300 satellites shown (`MAX_SHOWN = 300`).

**Fields on SatelliteMarker:**

| Field | Source | Notes |
|-------|--------|-------|
| `name` | TLE API `name` field | Satellite common name |
| `noradId` | TLE API `satelliteId` | Stringified integer |
| `alt` | `geo.height` from satellite.js | km above WGS84 ellipsoid |
| `type` | Hardcoded `'Satellite'` | Placeholder; EONET doesn't classify |
| `trail` | Empty `[]` | Not computed; orbital paths cause rendering artifacts |

---

## 2. Earthquakes

**File:** `src/services/earthquakes.ts`  
**Type:** `EarthquakeMarker`  
**Visual:** Orange/red dot (`eqColor(magnitude)`) with magnitude-scaled radius, plus pulsing ring  
**Poll interval:** 5 minutes  
**Cache TTL:** 5 minutes

**APIs (both fetched simultaneously):**
- `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson` — M2.5+ earthquakes from the past 24 hours
- `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson` — Significant earthquakes from the past 7 days

Both feeds use `Promise.allSettled` so a single-feed failure doesn't block the other. Duplicate events (events appearing in both feeds) are deduplicated by event `id`. Results are sorted by magnitude descending — the largest earthquakes appear first.

**Minimum magnitude filter:** `MIN_MAGNITUDE = 2.5`. Sub-threshold events are discarded during normalisation.

**Fields on EarthquakeMarker:**

| Field | Source | Notes |
|-------|--------|-------|
| `magnitude` | `properties.mag` | Richter/moment magnitude |
| `place` | `properties.place` | Human-readable location string |
| `timeMs` | `properties.time` | Unix milliseconds |
| `depth` | `geometry.coordinates[2]` | km below surface |
| `id` | `feature.id` | USGS event ID |

**USGS coordinate convention:** GeoJSON coordinates are `[longitude, latitude, depth]` — note longitude comes first.

---

## 3. Wildfires

**File:** `src/services/wildfires.ts`  
**Type:** `WildfireMarker`  
**Visual:** Orange-red dot with FRP-scaled opacity and radius  
**Poll interval:** 30 minutes  
**Cache TTL:** 30 minutes

**API:** `https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&limit=100&status=open`

NASA EONET returns open wildfire events. Each event has a `geometry` array of point observations over time. The most recent geometry entry (`geometry[geometry.length - 1]`) is used for current position.

**Limitation:** EONET does not provide fire radiative power (FRP) or brightness temperature. Default values of `frp: 50` and `brightness: 350` are used, which means wildfire dot sizing is uniform. The popup shows these values — they are placeholders.

**Fields on WildfireMarker:**

| Field | Source | Notes |
|-------|--------|-------|
| `brightness` | Hardcoded `350` | EONET doesn't expose this |
| `frp` | Hardcoded `50` | EONET doesn't expose this |
| `confidence` | Hardcoded `80` | EONET doesn't expose this |
| `acqDate` | `geo.date.slice(0, 10)` | ISO date of most recent observation |

---

## 4. Lightning

**File:** `src/services/lightning.ts`  
**Type:** `LightningMarker`  
**Visual:** Yellow dot (`#ffe000`), fixed radius 0.35  
**Poll interval:** 30 seconds  
**Cache TTL:** 30 minutes

**API:** `https://api.open-meteo.com/v1/forecast?latitude=...&longitude=...&current_weather=true`

Open-Meteo is queried for ~50 strategic grid points at once (the API accepts comma-separated lat/lng lists). Grid points are concentrated in high-lightning regions:

- Congo Basin (world's highest lightning density)
- Amazon Basin
- Maritime Continent (Indonesia/Malaysia)
- Tropical Americas and Caribbean
- South Asia (Bay of Bengal, India)
- Southeast Asia
- Tropical and sub-Saharan Africa
- US Great Plains (Tornado Alley)
- Central Europe
- Southern Brazil
- Southern China
- Northern Australia

Only grid points where `current_weather.weathercode` is in `{95, 96, 99}` (WMO thunderstorm codes) produce a marker. A grid point with code 95 is an active thunderstorm with slight or moderate rain; 96/99 indicate hail or heavy precipitation.

**Limitation:** The grid is fixed — it doesn't adapt to where thunderstorms actually are outside the grid. Lightning at a non-grid location won't be shown.

---

## 5. Volcanoes

**File:** `src/services/volcanoes.ts`  
**Type:** `VolcanoMarker`  
**Visual:** Red dot (`#ff2200`), fixed radius 0.5  
**Poll interval:** 60 minutes  
**Cache TTL:** 60 minutes

**API:** `https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&limit=50&status=open`

NASA EONET volcano events. Same structure as wildfires — the most recent geometry entry is used.

**Limitation:** EONET doesn't provide alert level (green/yellow/orange/red). All volcanoes render as red with `alertLevel: 'unknown'`. The original implementation used Smithsonian GVP which does provide alert levels, but GVP is blocked by Cloudflare for proxy requests. See [ADR 004](../architecture/adr/004-api-replacement-strategy.md).

---

## 6. Aurora

**File:** `src/services/aurora.ts`  
**Type:** `AuroraMarker`  
**Visual:** Green dots `rgba(0,255,136, min(1, probability/10))` — opacity scales with probability  
**Poll interval:** 30 minutes  
**Cache TTL:** 30 minutes

**API:** `https://services.swpc.noaa.gov/json/ovation_aurora_latest.json`

NOAA Space Weather Prediction Center's OVATION Prime model outputs a global forecast grid. The response contains a `coordinates` array of `[lng, lat, probability]` triples. Probability values range from 0 to 100 (percent chance of visible aurora).

Only coordinates with `probability >= 1` produce markers — otherwise the entire globe would be covered in near-zero aurora dots. In practice this means aurora markers appear at latitudes above ~55° N or below ~55° S during active geomagnetic conditions.

The forecast is updated every 30 minutes by NOAA. The grid covers all longitudes at 1-degree resolution and runs from pole to pole.

---

## 7. Meteors (fireballs)

**File:** `src/services/meteors.ts`  
**Type:** `MeteorMarker`  
**Visual:** Magenta sphere via `objectsData` at `alt: 0.01`, radius `max(0.8, min(1.8, magnitude/8))`  
**Poll interval:** 60 minutes  
**Cache TTL:** 60 minutes

**API:** `https://ssd-api.jpl.nasa.gov/fireball.api?limit=100` (via Vite proxy `/proxy/jpl`)

NASA JPL's Center for Near Earth Object Studies (CNEOS) Fireball Data API returns a field-indexed tabular format. The `fields` array declares column names; each row in `data` is an array of values at those indices.

**Field parsing:**

```
fields: ["date", "energy", "impact-e", "lat", "lat-dir", "lon", "lon-dir", "alt", "vel", ...]
data:   [["2024-01-15 03:22:00", "34", ..., "34.2", "N", "118.5", "W", ...], ...]
```

Latitude direction `S` negates the value; longitude direction `W` negates it. The `energy` field is total optical radiated energy in units of 10¹⁰ Joules and is used as the `magnitude` field (driving visual size).

These are historical events — the JPL API returns fireballs observed over the past several years, not live events. They're shown as "where it happened" markers.

**Why a proxy is needed:** The JPL API (`ssd-api.jpl.nasa.gov`) does not send CORS headers. Direct browser requests are blocked. The Vite proxy forwards `/proxy/jpl/*` to `https://ssd-api.jpl.nasa.gov`.

---

## 8. Storms

**File:** `src/services/storms.ts`  
**Type:** `StormMarker`  
**Visual:** Category-colored dot + pulsing ring; color from `['#aaaaff','#ffaa00','#ff6600','#ff3300','#cc0000','#880000']` by Saffir-Simpson category  
**Poll interval:** 10 minutes  
**Cache TTL:** 10 minutes

**API:** `https://www.nhc.noaa.gov/CurrentStorms/currentstorms.json` (via Vite proxy `/proxy/nhc`)

NOAA NHC provides a JSON feed of currently active tropical storms and hurricanes in all basins. The API supports two response shapes (`activeStorms` or `activeStormList`) — the code handles both.

**Coordinate parsing:** NHC returns coordinates as strings like `"25.4N"` or `"87.6W"`. The `parseCoord()` function extracts the numeric value and applies the directional sign.

**Saffir-Simpson classification:**

| Wind (knots) | Category |
|-------------|---------|
| < 64 | 0 (tropical storm) |
| 64–82 | 1 |
| 83–95 | 2 |
| 96–112 | 3 |
| 113–136 | 4 |
| ≥ 137 | 5 |

**Seasonal note:** The Atlantic hurricane season runs June–November. Outside this window, the API returns an empty storm list. The Pacific Northwest Pacific basin can have storms year-round. An empty response is valid and expected.

---

## 9. ISS

**File:** `src/services/iss.ts`  
**Type:** `IssMarker`  
**Visual:** Large magenta sphere (`#ff66ff`, emissive `#661133`) at actual orbital altitude (~0.066 earth radii) + pulsing ring (radius 4) + 15-minute trail arc  
**Poll interval:** 10 minutes (TLE fetch); position updates every 2 seconds (animation tick)  
**Cache TTL:** 10 minutes (TLE)

**API:** `https://tle.ivanstanojevic.me/api/tle/25544` — ISS has NORAD ID 25544.

**Position computation:** `computeIss(satrec)` propagates to `new Date()` and also computes 15 past-minute positions for the trail:

```
trail = [current, t-1min, t-2min, ..., t-15min]
```

Each trail point is `[lng, lat, altKm]`. The `pathsData` layer renders this as a dashed arc fading from transparent to white, showing the ISS's recent orbital track.

**Velocity:** Computed from the ECI velocity vector (`sqrt(vx² + vy² + vz²)`). Typical ISS velocity is ~7.7 km/s. Falls back to `7.7` if the propagator returns a boolean for velocity.

**Live updates:** The 2-second animation tick calls `propagateIssNow()` which re-runs `computeIss` with the cached `SatRec` — no network call. The ISS moves ~15 km every 2 seconds, so motion is clearly visible.
