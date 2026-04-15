# ADR 003: objectsData with THREE.js spheres for satellites and ISS

**Status:** Accepted

## Context

Satellites orbit at altitudes from ~200 km (LEO) to 35,786 km (GEO). ISS orbits at ~420 km. Showing satellites at their correct altitude — visually floating above the globe — is important for user understanding of orbital mechanics.

globe.gl's `pointsData` API was the first approach tried.

## Decision

Use `objectsData` with shared THREE.js `SphereGeometry` meshes for satellites and ISS. Satellites and ISS are excluded from `pointsData` entirely.

## Alternatives considered

### Option A: pathsData orbital rings

Compute 60 points along each satellite's full orbit and render as a `pathsData` polyline at orbital altitude.

Pros: Shows the actual orbit arc — intuitive representation of "where the satellite goes."

Cons: globe.gl renders the full polyline in 3D space, including the arc behind the globe. For any orbit that spans more than ~90° as seen from the viewer, the back-arc appears as a line through empty space, creating a "wedge" or "fan" artifact. GEO and MEO satellites at high altitude make this severe — the wedge spans the entire visible globe face and appears as giant radiating lines.

Attempted mitigation (LEO-only filter): filtering to satellites with `alt < 2000 km` reduced but did not eliminate the artifact. Even LEO satellites have long enough arcs to trigger it at certain viewing angles.

### Option B: pointsData cylinders at actual altitude

Place satellites as `pointsData` entries with `alt = sat.alt / 6371` (actual altitude in globe radius units).

Pros: Simple — one line of code change.

Cons: `pointsData` renders each point as a cylinder from the globe surface to the `alt` position. GEO satellites at `alt = 5.6` (globe radii) render as columns 5.6× the Earth's radius tall — visually identical to the "ray" artifact from pathsData. Even LEO satellites at `alt = 0.066` (ISS altitude) render as a noticeable bar. The cylinder is unavoidable in `pointsData`.

### Option C: pointsData at fixed surface altitude (alt: 0.005)

Cap all satellites at `alt: 0.005` — same as surface markers. No altitude encoding.

Pros: Eliminates the cylinder artifact. All dots are flat on the surface.

Cons: Satellites appear on the globe surface, not in orbit. Users lose spatial intuition about orbital altitude. ISS appears to be on the ground. Not acceptable for an app that's fundamentally about showing things in space.

### Option D: objectsData with THREE.js SphereGeometry (chosen)

Use globe.gl's `objectsData` API, which places arbitrary THREE.js objects at `{lat, lng, altitude}`. Create `SphereGeometry` meshes for each satellite. The sphere is rendered as a point in 3D space at the correct altitude — not a cylinder.

Pros: Spheres are rendered *at* the altitude, not *up to* it. No cylinder artifact. No path artifact. Correct spatial representation.

Cons: globe.gl calls `objectThreeObject()` once per object per `objectsData` update. With 300 satellites updating every 2 seconds, this creates and destroys 300 mesh objects per tick. Geometries and materials are created once at init time and shared, which reduces this overhead significantly. For thousands of objects, `InstancedMesh` would be needed.

## Rationale

`objectsData` is the only globe.gl API that places an object *at* a position without an anchoring artifact below it. The THREE.js dual-instance problem (which causes `instanceof THREE.Mesh` to fail) is solved by `resolve.dedupe: ['three']` in `vite.config.ts`.

## Trade-offs

`objectsData` objects do not participate in the `pointsData` click handler. A separate `onObjectClick` handler is needed. This is wired in `GlobeApp.init()`.

GEO satellites are altitude-capped at `0.5` globe radii (~3,185 km display altitude) in `flushObjects()`. Their true altitude (35,786 km = 5.6 globe radii) would place them far from the globe and nearly off-screen at normal zoom. The cap is a visual compromise.

## Consequences

Any future layer that needs markers at altitude (e.g. aircraft, space debris) should use `objectsData`. The `markerToPoint()` function in `GlobeApp.ts` handles only surface-level markers.

The THREE.js deduplication in `vite.config.ts` is load-bearing. Removing `resolve.dedupe: ['three']` breaks `objectsData` silently.
