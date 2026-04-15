# ADR 002: pointsData (WebGL) for surface markers, not htmlElementsData

**Status:** Accepted

## Context

globe.gl offers two ways to place markers at lat/lng positions:

1. `htmlElementsData` — positions arbitrary DOM elements (HTML/CSS) at globe coordinates. Allows full CSS styling, animation, and complex visuals.
2. `pointsData` — renders WebGL cylinder primitives. Lightweight but limited to color and radius.

The initial implementation attempted to use `htmlElementsData` with styled `<div>` elements for each marker.

## Decision

Use `pointsData` for all surface-level markers (earthquakes, wildfires, lightning, volcanoes, aurora, meteors, storms). Use `objectsData` with THREE.js for orbital markers (satellites, ISS).

## Alternatives considered

### Option A: htmlElementsData

Each marker is a DOM element. Full control over appearance — can use CSS animations, SVG icons, complex layouts.

Pros: Visual flexibility. Easy to style per-category. No WebGL knowledge needed.

Cons: Crashes or degrades severely with more than ~100 elements. Each DOM element requires a CSS transform update every frame as the globe rotates. With 300 satellites + hundreds of earthquake markers, this is thousands of layout recalculations per frame → browser hangs. Additionally, globe.gl had a known crash in certain versions when `htmlElementsData` was used with large arrays.

### Option B: pointsData (chosen)

Markers are WebGL cylinder primitives rendered in a single draw call.

Pros: Handles thousands of points at 60fps. Predictable performance. No DOM manipulation during rotation.

Cons: Limited visuals — only cylinder radius, color, and altitude. Can't render complex icons or multi-line text.

## Rationale

The satellite layer alone has 300 objects. Earthquakes can have hundreds. Aurora can have thousands of grid points. DOM-based rendering collapses at these scales. WebGL is the only viable approach for multi-layer use.

Visual expressiveness is achieved through color encoding and size scaling (radius/altitude proportional to data values) rather than complex per-marker HTML.

## Trade-offs

Marker visuals are limited to colored dots of varying sizes. There are no SVG icons, animated CSS, or rich per-marker UI attached to the globe points. The `EventPopup` handles rich display on click, which compensates for the minimal point visuals.

## Consequences

All render layer code uses the globe.gl primitive APIs. Adding a layer requires understanding globe.gl's `pointsData`, `ringsData`, `pathsData`, or `objectsData` semantics. No CSS framework knowledge needed.
