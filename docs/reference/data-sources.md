# Data sources reference

Every external API used by Omni-Eyes.

---

## tle.ivanstanojevic.me — Satellite TLEs

| Property | Value |
|----------|-------|
| Base URL | `https://tle.ivanstanojevic.me/api/tle/` |
| Auth | None |
| CORS | Yes |
| Update frequency | Daily (mirrors Celestrak) |
| Rate limit | Not documented; 3 concurrent pages work reliably |
| Proxy required | No |

**Endpoints used:**

`GET /api/tle/?page-size=100&page={n}` — Paginated list of TLE entries.  
`GET /api/tle/25544` — Single TLE for ISS (NORAD ID 25544).

**Response shape (list):**
```json
{
  "member": [
    {
      "satelliteId": 25544,
      "name": "ISS (ZARYA)",
      "line1": "1 25544U 98067A ...",
      "line2": "2 25544 ..."
    }
  ]
}
```

**Notes:** Pages 1–3 return ~300 entries covering active LEO, MEO, and GEO objects. TLEs older than ~2 weeks produce increasing propagation error. The API does not document a maximum page number; pages beyond the catalog size return empty `member` arrays.

---

## USGS Earthquake GeoJSON feeds

| Property | Value |
|----------|-------|
| Base URL | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/` |
| Auth | None |
| CORS | Yes |
| Update frequency | Every 1 minute |
| Rate limit | None documented |
| Proxy required | No |

**Endpoints used:**

`GET /summary/2.5_day.geojson` — All M2.5+ earthquakes in the past 24 hours.  
`GET /summary/significant_week.geojson` — Significant earthquakes in the past 7 days.

**Response shape:** Standard GeoJSON `FeatureCollection`. Each feature:
```json
{
  "id": "us7000abc1",
  "properties": { "mag": 5.2, "place": "15km SE of City, Country", "time": 1713200000000 },
  "geometry": { "type": "Point", "coordinates": [-118.5, 34.2, 10.5] }
}
```
Coordinate order: `[longitude, latitude, depth_km]`.

---

## NASA EONET v3 — Wildfires and Volcanoes

| Property | Value |
|----------|-------|
| Base URL | `https://eonet.gsfc.nasa.gov/api/v3/` |
| Auth | None |
| CORS | Yes |
| Update frequency | Several times per day |
| Rate limit | Not documented |
| Proxy required | No |

**Endpoints used:**

`GET /events?category=wildfires&limit=100&status=open`  
`GET /events?category=volcanoes&limit=50&status=open`

**Response shape:**
```json
{
  "events": [
    {
      "id": "EONET_1234",
      "title": "Kilauea Volcano, Hawaii",
      "geometry": [
        { "date": "2024-04-15T00:00:00Z", "type": "Point", "coordinates": [-155.29, 19.41] }
      ]
    }
  ]
}
```

The `geometry` array is a time series of the event's known positions. Only the last entry is used (`geometry[geometry.length - 1]`) to show current location.

**Limitations:** EONET does not provide alert levels for volcanoes or fire radiative power for wildfires. These fields are hardcoded to placeholder values.

---

## NOAA OVATION Aurora forecast

| Property | Value |
|----------|-------|
| URL | `https://services.swpc.noaa.gov/json/ovation_aurora_latest.json` |
| Auth | None |
| CORS | Yes |
| Update frequency | Every 30 minutes |
| Rate limit | None |
| Proxy required | No |

**Response shape:**
```json
{
  "Forecast Time": "2024-04-15 12:30:00",
  "coordinates": [
    [-180, -90, 0],
    [-179, -90, 0],
    ...
    [0, 78, 45],
    ...
  ]
}
```

Each triple is `[longitude, latitude, probability]`. Probability is 0–100. The grid covers all longitudes at 1-degree resolution over both polar regions.

---

## Open-Meteo — Lightning detection via thunderstorm codes

| Property | Value |
|----------|-------|
| Base URL | `https://api.open-meteo.com/v1/forecast` |
| Auth | None |
| CORS | Yes |
| Update frequency | Hourly (model updates) |
| Rate limit | 10,000 requests/day on free tier |
| Proxy required | No |

**Endpoint used:**

`GET /v1/forecast?latitude={lats}&longitude={lons}&current_weather=true`

Accepts comma-separated latitude and longitude lists (up to 100 locations per request). Returns an array of current weather objects.

**Response shape (array of locations):**
```json
[
  { "latitude": 0.0, "longitude": 18.0, "current_weather": { "weathercode": 95, "time": "2024-04-15T12:00" } },
  ...
]
```

**WMO weather codes for thunderstorms:**

| Code | Meaning |
|------|---------|
| 95 | Thunderstorm (slight or moderate) |
| 96 | Thunderstorm with slight hail |
| 99 | Thunderstorm with heavy hail |

---

## NASA JPL CNEOS Fireball Data API

| Property | Value |
|----------|-------|
| URL | `https://ssd-api.jpl.nasa.gov/fireball.api` |
| Auth | None |
| CORS | **No — proxy required** |
| Update frequency | As new fireballs are reported (days to weeks) |
| Rate limit | Not documented |
| Proxy path | `/proxy/jpl/fireball.api` |

**Endpoint used:**

`GET /fireball.api?limit=100` — Most recent 100 fireball events.

**Response shape:**
```json
{
  "count": "100",
  "fields": ["date", "energy", "impact-e", "lat", "lat-dir", "lon", "lon-dir", "alt", "vel", "vel-comp", "total-vel"],
  "data": [
    ["2024-01-15 03:22:00", "34", "0.05", "34.2", "N", "118.5", "W", null, null, null, null],
    ...
  ]
}
```

Fields are positional — use the `fields` array to find column indices. The `energy` field is total optical radiated energy in units of 10¹⁰ J.

---

## NOAA NHC — Active tropical storms

| Property | Value |
|----------|-------|
| URL | `https://www.nhc.noaa.gov/CurrentStorms/currentstorms.json` |
| Auth | None |
| CORS | **No — proxy required** |
| Update frequency | Every 6 hours (or more frequently during active storms) |
| Rate limit | None |
| Proxy path | `/proxy/nhc/CurrentStorms/currentstorms.json` |

**Response shape:**
```json
{
  "activeStorms": [
    {
      "id": "AL012024",
      "name": "ALBERTO",
      "basin": "AL",
      "classification": "HU",
      "intensity": "75",
      "latitude": "25.4N",
      "longitude": "87.6W"
    }
  ]
}
```

The response may use `activeStorms` or `activeStormList` as the key — both are handled. Wind intensity is in knots. Coordinates are in `{value}{direction}` string format (e.g., `"25.4N"`).

**Seasonal availability:** Returns an empty list (or a list with no `activeStorms` key) during off-season. This is not an error.
