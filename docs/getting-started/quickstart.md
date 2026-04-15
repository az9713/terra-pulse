# Quickstart

Running Omni-Eyes from scratch takes about five minutes.

See [prerequisites](prerequisites.md) before starting.

---

**1. Clone the repository**

```bash
git clone https://github.com/az9713/terra-pulse.git
cd terra-pulse
```

**2. Install dependencies**

```bash
npm install
```

Expected output:
```
added 312 packages in 18s
```

**3. Start the dev server**

```bash
npm run dev
```

Expected output:
```
  VITE v5.x.x  ready in 432 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

**4. Open the app**

Navigate to `http://localhost:5173` in your browser. You should see a dark 3D globe slowly rotating against a star field.

**5. Enable a layer**

Click **EARTHQUAKES** in the top-left panel. The button lights up in orange. After 1–3 seconds, orange pulsing rings appear at recent seismic activity sites around the world.

Click **ISS** to enable the International Space Station. A pink sphere appears above the globe and moves visibly every 2 seconds.

---

## What just ran

`npm run dev` launches Vite's dev server which:
- Serves `index.html` at `localhost:5173`
- Compiles TypeScript on demand (no separate `tsc` step needed for dev)
- Starts five reverse-proxy routes for APIs that block direct browser access (NHC, JPL, and legacy proxies)

When you enable a layer, `main.ts` starts a poll loop for that layer's service. The service fetches data, normalises it into `GlobeMarker[]`, and passes it to `GlobeApp.setData()`. The globe re-renders within one animation frame.

---

## Build for production

```bash
npm run build
```

Output goes to `dist/`. Serve it with any static file server:

```bash
npx serve dist
```

> **Warning:** The Vite proxy only runs in dev mode. In production you need a real reverse proxy (nginx, Cloudflare Worker, etc.) for the NHC and JPL endpoints. See [configuration reference](../reference/configuration.md) for proxy details.

---

## Next steps

- [Globe rendering](../concepts/globe-rendering.md) — understand how the four render layers work
- [Data layers](../concepts/data-layers.md) — what each layer shows and which API it uses
- [Orbital propagation](../concepts/orbital-propagation.md) — how satellite positions are computed client-side
