# Configuration reference

## vite.config.ts

```ts
export default defineConfig({
  resolve: {
    alias: { '@': '/src' },
    dedupe: ['three'],
  },
  server: { proxy: { ... } },
  build: { target: 'esnext' },
  optimizeDeps: { esbuildOptions: { target: 'esnext' } },
});
```

### `resolve.alias`

| Alias | Resolves to |
|-------|------------|
| `@` | `/src` |

Allows `import { ... } from '@/types'` instead of relative paths. Used throughout the codebase.

### `resolve.dedupe`

Value: `['three']`

Forces Vite to use a single instance of `three` regardless of nested `node_modules`. Without this, globe.gl's bundled THREE and the project's direct THREE import are different objects. When `objectsData` creates a `THREE.Mesh`, globe.gl's renderer checks `instanceof THREE.Mesh` — if the two THREEs are different, this check fails silently and objects don't render.

### `server.proxy`

The dev server proxy forwards matching paths to external origins and rewrites the path prefix:

| Proxy path | Target origin | Used by |
|-----------|--------------|---------|
| `/proxy/firms` | `https://firms.modaps.eosdis.nasa.gov` | Unused (legacy) |
| `/proxy/lightning` | `https://www.lightningmaps.org` | Unused (legacy) |
| `/proxy/volcano` | `https://volcano.si.edu` | Unused (legacy) |
| `/proxy/nhc` | `https://www.nhc.noaa.gov` | `storms.ts` |
| `/proxy/jpl` | `https://ssd-api.jpl.nasa.gov` | `meteors.ts` |

> **Warning:** Three proxy entries (`/proxy/firms`, `/proxy/lightning`, `/proxy/volcano`) are legacy rules from earlier API choices that were replaced. They cause no harm but can be removed.

> **Warning:** Vite's `server.proxy` only runs in dev mode (`npm run dev`). Production builds served from `dist/` need a real reverse proxy for NHC and JPL endpoints.

### `build.target` and `optimizeDeps.esbuildOptions.target`

Both set to `'esnext'`. This allows modern JavaScript features (top-level await, bigint literals, etc.) and prevents Vite from down-compiling globe.gl's modern syntax.

---

## Layer definitions (`src/config/layers.ts`)

Complete `LAYER_DEFINITIONS` array:

| Key | Icon | Label | Color | Poll interval |
|-----|------|-------|-------|--------------|
| `satellites` | 🛰️ | Satellites | `#00d4ff` | 10 min |
| `earthquakes` | 🌍 | Earthquakes | `#ff8c00` | 5 min |
| `wildfires` | 🔥 | Wildfires | `#ff3300` | 30 min |
| `lightning` | ⚡ | Lightning | `#ffe000` | 30 s |
| `volcanoes` | 🌋 | Volcanoes | `#ff4500` | 60 min |
| `aurora` | 🌌 | Aurora | `#00ff88` | 30 min |
| `meteors` | ☄️ | Meteors | `#ff44ff` | 60 min |
| `storms` | 🌀 | Storms | `#aa88ff` | 10 min |
| `iss` | 🚀 | ISS | `#ff66ff` | 10 min |

The `color` field is used for:
- The active button border and text in `LayerToggle`
- The background tint on active buttons (`rgba(R,G,B,0.15)`)

---

## Constants

### `src/services/satellites.ts`

| Constant | Value | Meaning |
|----------|-------|---------|
| `CACHE_KEY` | `'satellites-tle'` | localStorage key prefix: `omni:satellites-tle` |
| `CACHE_TTL` | `600_000` ms | 10 minutes |
| `MAX_SHOWN` | `300` | Maximum satellites in objectsData per frame |

### `src/globe/GlobeApp.ts`

| Constant | Value | Meaning |
|----------|-------|---------|
| `PERFORMANCE_BUDGET` | `5000` | Maximum total points in `pointsData` |

### `src/services/iss.ts`

| Constant | Value | Meaning |
|----------|-------|---------|
| `TRAIL_MINUTES` | `15` | Minutes of orbital history in the ISS trail |

### `src/services/lightning.ts`

| Constant | Value | Meaning |
|----------|-------|---------|
| `CACHE_TTL` | `1_800_000` ms | 30 minutes |
| Grid size | ~50 points | Hard-coded strategic locations |

### `src/services/earthquakes.ts`

| Constant | Value | Meaning |
|----------|-------|---------|
| `MIN_MAGNITUDE` | `2.5` | Sub-threshold events are discarded |

### `src/utils/poll.ts`

| Option | Default | Meaning |
|--------|---------|---------|
| `maxBackoffMultiplier` | `4` | Maximum backoff = 4× base interval |
| Visibility stagger | `150` ms | Delay after tab focus before fetching |

---

## tsconfig.json (key fields)

The project uses strict TypeScript:

```json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

`"moduleResolution": "bundler"` tells TypeScript to resolve modules the same way Vite does — compatible with bare specifiers and the `@` alias.
