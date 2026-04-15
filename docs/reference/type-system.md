# Type system reference

All TypeScript types defined in `src/types.ts`.

---

## GlobeMarker

The core discriminated union. Every marker rendered on the globe is one of these nine variants:

```ts
type GlobeMarker =
  | SatelliteMarker
  | EarthquakeMarker
  | WildfireMarker
  | LightningMarker
  | VolcanoMarker
  | AuroraMarker
  | MeteorMarker
  | StormMarker
  | IssMarker;
```

All variants share `_lat: number` and `_lng: number`. The `_kind` field is the discriminant — used in every `switch (m._kind)` in `GlobeApp.ts` and `EventPopup.ts`.

---

## SatelliteMarker

```ts
interface SatelliteMarker {
  _kind: 'satellite';
  _lat: number;
  _lng: number;
  name: string;       // e.g. "ISS (ZARYA)"
  noradId: string;    // e.g. "25544"
  alt: number;        // km above WGS84 ellipsoid
  type: string;       // always "Satellite" (placeholder)
  trail: [number, number, number][];  // [lng, lat, altKm] — currently always []
}
```

---

## EarthquakeMarker

```ts
interface EarthquakeMarker {
  _kind: 'earthquake';
  _lat: number;
  _lng: number;
  id: string;         // USGS event ID, e.g. "us7000abc1"
  magnitude: number;  // Moment magnitude (Mw)
  place: string;      // e.g. "15km SE of Pāhala, Hawaii"
  timeMs: number;     // Unix milliseconds of earthquake origin time
  depth: number;      // km below surface
}
```

---

## WildfireMarker

```ts
interface WildfireMarker {
  _kind: 'wildfire';
  _lat: number;
  _lng: number;
  brightness: number; // Kelvin — hardcoded 350 (EONET doesn't provide)
  frp: number;        // Fire Radiative Power MW — hardcoded 50
  confidence: number; // 0–100 — hardcoded 80
  acqDate: string;    // ISO date of most recent EONET observation
}
```

---

## LightningMarker

```ts
interface LightningMarker {
  _kind: 'lightning';
  _lat: number;
  _lng: number;
  timeMs: number;     // Unix milliseconds when marker was created (not the strike time)
}
```

---

## VolcanoMarker

```ts
interface VolcanoMarker {
  _kind: 'volcano';
  _lat: number;
  _lng: number;
  name: string;         // EONET event title, e.g. "Kilauea Volcano, Hawaii"
  alertLevel: 'green' | 'yellow' | 'orange' | 'red' | 'unknown';
                        // always 'unknown' — EONET doesn't expose alert level
  country: string;      // always '' — not provided by EONET
  lastActivity: string; // ISO date of most recent EONET geometry
}
```

---

## AuroraMarker

```ts
interface AuroraMarker {
  _kind: 'aurora';
  _lat: number;
  _lng: number;
  probability: number;  // 0–100 from NOAA OVATION model
}
```

---

## MeteorMarker

```ts
interface MeteorMarker {
  _kind: 'meteor';
  _lat: number;
  _lng: number;
  name: string;         // e.g. "Fireball 2024-01-15"
  magnitude: number;    // Total optical energy × 10¹⁰ J (from JPL energy field)
  date: string;         // ISO datetime string
  description: string;  // e.g. "Energy: 34 × 10¹⁰ J"
}
```

---

## StormMarker

```ts
interface StormMarker {
  _kind: 'storm';
  _lat: number;
  _lng: number;
  id: string;       // NHC storm ID, e.g. "AL012024"
  name: string;     // e.g. "ALBERTO"
  category: number; // 0 = tropical storm, 1–5 = Saffir-Simpson hurricane category
  windKph: number;  // maximum sustained wind speed in km/h (converted from knots)
  basin: string;    // NHC basin code, e.g. "AL" (Atlantic), "EP" (Eastern Pacific)
}
```

---

## IssMarker

```ts
interface IssMarker {
  _kind: 'iss';
  _lat: number;
  _lng: number;
  alt: number;      // km above WGS84 — typically ~420 km
  velocity: number; // km/s — typically ~7.7 km/s
  trail: [number, number, number][];  // [lng, lat, altKm], 16 points (current + 15 past min)
}
```

---

## MapLayers

```ts
interface MapLayers {
  satellites: boolean;
  earthquakes: boolean;
  wildfires: boolean;
  lightning: boolean;
  volcanoes: boolean;
  aurora: boolean;
  meteors: boolean;
  storms: boolean;
  iss: boolean;
}

const DEFAULT_LAYERS: MapLayers = {
  satellites: false,
  earthquakes: true,  // only earthquakes enabled on startup
  wildfires: false,
  lightning: false,
  volcanoes: false,
  aurora: false,
  meteors: false,
  storms: false,
  iss: false,
};
```

---

## LayerDefinition

```ts
interface LayerDefinition {
  key: keyof MapLayers;   // identifies the layer
  icon: string;           // emoji for the toggle button
  label: string;          // display label
  color: string;          // CSS hex color for active state in the UI
  pollIntervalMs: number; // base interval for the poll loop
}
```

Defined in `src/config/layers.ts` as `LAYER_DEFINITIONS: LayerDefinition[]` and `LAYER_MAP: Map<string, LayerDefinition>`.
