# ADR 005: Two-tier memory + localStorage cache

**Status:** Accepted

## Context

Each service fetches from an external API. Without caching:
- Toggling a layer off and back on immediately triggers another network request
- Re-enabling a layer after a short absence would wait for the full fetch
- Refreshing the page means all data is lost and must be re-fetched (including expensive TLE fetches)

The goal is to eliminate redundant requests while keeping data reasonably fresh.

## Decision

Implement a two-tier cache:
- **Tier 1:** In-memory `Map<string, CacheEntry>` — fast, session-scoped
- **Tier 2:** `localStorage` with `omni:` namespace prefix — slower, survives page reload

Both tiers store `{ value: T, expiresAt: number }`. TTLs match each service's poll interval.

## Alternatives considered

### Option A: Memory-only cache

A plain `Map`. Fast, simple, no serialisation cost.

Pros: Zero complexity. No browser API dependencies.

Cons: Lost on every page reload. A TLE fetch for 300 satellites (~3 HTTP requests) must repeat every cold-start. On slow connections, this adds 2–5 seconds of delay before any satellite appears.

### Option B: localStorage-only cache

Read from localStorage on every cache check. Write to localStorage on every fetch.

Pros: Persists across reloads. Single code path.

Cons: `localStorage.getItem` + `JSON.parse` on every access adds measurable latency for large payloads (e.g. aurora grid with thousands of points). The memory tier eliminates this after the first read.

### Option C: Two-tier (chosen)

Memory check first. localStorage check on memory miss. Memory promotion on localStorage hit.

```
cacheGet(key):
  1. Check memCache → return if valid
  2. Check localStorage → return + promote to memCache if valid
  3. Return null
```

Pros: Memory speed for repeated reads within a session. Persistence for cold starts. localStorage errors (storage full, private mode) fail silently — memory tier still works.

Cons: Two code paths. Slightly more complex than either single-tier approach.

## Rationale

The TLE cache (`satellites-tle`, `iss-tle`) is the primary beneficiary. Satellite TLE data is ~150KB of text. Fetching it on every reload is noticeably slow. With localStorage caching, the data survives reload and is available in ~1ms instead of ~500ms.

For smaller payloads (earthquakes, volcanoes), the localStorage benefit is smaller but non-zero — still eliminates a network round trip on reload.

## Trade-offs

localStorage has a ~5MB limit per origin. The aurora grid (up to ~10,000 `[lng, lat, prob]` triples serialised to JSON) is the largest cache entry at ~400KB. Total across all layers is typically 2–4MB, within the limit. If the limit is exceeded, `localStorage.setItem` throws, caught silently — the in-memory tier continues functioning.

The `omni:` prefix prevents collisions if the origin hosts other apps. Any app using the same origin without the prefix won't interfere.

## Consequences

The `cacheClear(key)` function is available but not called anywhere in the current codebase. It could be exposed as a dev utility (`localStorage.clear()` in the console also works). Stale data in localStorage (e.g. from a bad TLE epoch) can be cleared manually.

All cached values must be JSON-serialisable. This works for all current marker types but would fail for non-serialisable data like `SatRec` objects — which is why the `satellites-tle` cache stores the raw TLE strings and re-parses them with `twoline2satrec()` on each cache hit.
