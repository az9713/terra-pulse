# Caching

Every service uses a two-tier cache before making a network request. The cache eliminates redundant API calls when layers are toggled off and on, and survives page navigation within a session.

## Two-tier architecture

**Tier 1: In-memory Map**

```ts
const memCache = new Map<string, CacheEntry<unknown>>();
```

A plain JavaScript `Map` keyed by cache key. Fast (nanosecond lookups). Cleared when the page reloads. This is the primary cache — all reads check here first.

**Tier 2: localStorage**

Keyed as `omni:<key>` (e.g. `omni:satellites-tle`). Slower than memory but survives page reloads. When a memory cache miss occurs, the code checks localStorage and promotes the entry back to memory if it's still valid.

## API

```ts
// Read — returns null on miss or expiry
cacheGet<T>(key: string): T | null

// Write — writes to both tiers
cacheSet<T>(key: string, value: T, ttlMs: number): void

// Invalidate — removes from both tiers
cacheClear(key: string): void
```

## Cache keys and TTLs

| Key | TTL | Owner |
|-----|-----|-------|
| `satellites-tle` | 10 min | `satellites.ts` (stores the parsed `SatRecEntry[]`) |
| `iss-tle` | 10 min | `iss.ts` (stores `{ tle1, tle2 }` strings) |
| `earthquakes` | 5 min | `earthquakes.ts` |
| `wildfires` | 30 min | `wildfires.ts` |
| `lightning` | 30 min | `lightning.ts` |
| `volcanoes` | 60 min | `volcanoes.ts` |
| `aurora` | 30 min | `aurora.ts` |
| `meteors` | 60 min | `meteors.ts` |
| `storms` | 10 min | `storms.ts` |

> **Note:** Cache TTLs match poll intervals. A cache hit means "data is still fresh enough for this interval." If the TTL were shorter than the poll interval, you'd get redundant fetches; longer would mean stale data.

## Storage failure handling

Both `localStorage` reads and writes are wrapped in `try/catch`. Failures (storage full, private mode restrictions, serialisation errors) fall through silently. The in-memory tier still works in all cases.

localStorage values are JSON-serialised. The `CacheEntry<T>` shape stored in localStorage:

```ts
{ value: T, expiresAt: number }  // expiresAt is Unix milliseconds
```

## Interaction with propagation

The satellite and ISS caches store the parsed `SatRec` data (or TLE strings), not position data. Positions are never cached — they're always computed fresh by the propagation functions. This is intentional: positions change constantly, and storing them in cache would just produce stale coordinates.

The `satellites-tle` cache stores `SatRecEntry[]` (the parsed, ready-to-propagate form). The `iss-tle` cache stores `{ tle1, tle2 }` strings and re-parses them on each cache hit — a minor inefficiency, but `twoline2satrec` is fast.

## localStorage size considerations

Each service stores its full marker array in localStorage. The largest dataset is aurora (up to ~10,000 grid points). At ~40 bytes per `AuroraMarker` JSON, that's ~400KB per aurora cache entry. Total cached data across all layers is typically 2–4MB. localStorage is usually capped at 5–10MB per origin. If storage fills, writes fail silently and the memory-only tier continues working.
