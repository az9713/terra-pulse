# ADR 004: API replacement strategy for unavailable sources

**Status:** Accepted

## Context

The original architecture specified specific APIs for each layer. During implementation, three APIs failed:

1. **LightningMaps.org** (`/data.json`) — HTTP 404. The endpoint no longer exists.
2. **Smithsonian GVP** (volcano data) — HTTP 403 blocked by Cloudflare. The proxy cannot bypass Cloudflare's bot detection.
3. **AMS Fireball API** — The CORS proxy rule (`/proxy/ams`) was misconfigured. Requests were intercepted by the Vite dev server and returned the Vite index HTML page instead of the API response.

Each failure required finding a replacement API that met the constraints: public domain data, accessible from a browser (CORS or proxy), no API key.

## Decisions

### Lightning: LightningMaps → Open-Meteo thunderstorm grid

**Replacement:** Poll ~50 strategic grid points against the Open-Meteo current weather API. Filter for WMO thunderstorm codes (95, 96, 99).

**Rationale:** Open-Meteo is a free, CORS-friendly weather API with no API key requirement. It doesn't provide real-time lightning strike positions — instead, it identifies locations with active thunderstorm conditions. This is a proxy for lightning activity rather than actual strike data, which is a meaningful trade-off (real-time global lightning strike APIs require paid subscriptions).

**Limitation:** Coverage is limited to ~50 hard-coded grid points. Lightning activity outside these points is invisible.

### Volcanoes: Smithsonian GVP → NASA EONET

**Replacement:** NASA EONET v3 volcano events (`?category=volcanoes&status=open`).

**Rationale:** EONET is CORS-friendly, no API key, public domain, and maintained by NASA. It provides active volcanic event locations in real time. The trade-off is that EONET doesn't expose alert levels (green/yellow/orange/red) — all volcanoes render with `alertLevel: 'unknown'` and the uniform red color encoding.

**Alternative considered:** Scraping GVP's public HTML table. Rejected because HTML scraping is fragile and subject to the same Cloudflare block on the proxy.

### Meteors: AMS API → NASA JPL CNEOS Fireball API

**Replacement:** `https://ssd-api.jpl.nasa.gov/fireball.api` via a new `/proxy/jpl` Vite proxy rule.

**Rationale:** JPL's fireball database is authoritative (NASA-maintained), well-structured (field-indexed tabular format), and comprehensive (100+ historical events). The trade-off is that it's a historical dataset rather than real-time — fireball events are reported hours to days after observation.

**Why proxy needed:** The JPL API (`ssd-api.jpl.nasa.gov`) does not send `Access-Control-Allow-Origin` headers. Browser fetch is blocked without a proxy.

## General principle

When an API is unavailable, the replacement must meet all of:
1. No API key (the project design is keyless)
2. Browser-accessible (either CORS headers or can be proxied)
3. Covers the same geographic domain (global or close to it)
4. Free tier sufficient for polling at the layer's interval

It is acceptable to lose fidelity (e.g., no alert levels for volcanoes, historical rather than real-time meteors) in exchange for reliability.

## Consequences

Three legacy proxy rules remain in `vite.config.ts` (`/proxy/firms`, `/proxy/lightning`, `/proxy/volcano`) from the original API choices. They are harmless but unused and can be removed to clean up the config.

The `WildfireMarker` type has `brightness`, `frp`, and `confidence` fields that are always hardcoded to placeholder values because EONET doesn't provide them. The popup shows these values. This is misleading and should be addressed if a better wildfire API is found.
