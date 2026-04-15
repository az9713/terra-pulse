// ─── Globe Markers ──────────────────────────────────────────────────────────

export type GlobeMarker =
  | SatelliteMarker
  | EarthquakeMarker
  | WildfireMarker
  | LightningMarker
  | VolcanoMarker
  | AuroraMarker
  | MeteorMarker
  | StormMarker
  | IssMarker;

export interface SatelliteMarker {
  _kind: 'satellite';
  _lat: number;
  _lng: number;
  name: string;
  noradId: string;
  alt: number;       // km
  type: string;
  trail: [number, number, number][]; // [lng, lat, alt]
}

export interface EarthquakeMarker {
  _kind: 'earthquake';
  _lat: number;
  _lng: number;
  id: string;
  magnitude: number;
  place: string;
  timeMs: number;
  depth: number;     // km
}

export interface WildfireMarker {
  _kind: 'wildfire';
  _lat: number;
  _lng: number;
  brightness: number;
  frp: number;       // fire radiative power MW
  confidence: number;
  acqDate: string;
}

export interface LightningMarker {
  _kind: 'lightning';
  _lat: number;
  _lng: number;
  timeMs: number;
}

export interface VolcanoMarker {
  _kind: 'volcano';
  _lat: number;
  _lng: number;
  name: string;
  alertLevel: 'green' | 'yellow' | 'orange' | 'red' | 'unknown';
  country: string;
  lastActivity: string;
}

export interface AuroraMarker {
  _kind: 'aurora';
  _lat: number;
  _lng: number;
  probability: number; // 0–100
}

export interface MeteorMarker {
  _kind: 'meteor';
  _lat: number;
  _lng: number;
  name: string;
  magnitude: number;
  date: string;
  description: string;
}

export interface StormMarker {
  _kind: 'storm';
  _lat: number;
  _lng: number;
  id: string;
  name: string;
  category: number;  // 0 = tropical storm, 1–5 = hurricane cat
  windKph: number;
  basin: string;
}

export interface IssMarker {
  _kind: 'iss';
  _lat: number;
  _lng: number;
  alt: number;       // km
  velocity: number;  // km/s
  trail: [number, number, number][]; // [lng, lat, alt]
}

// ─── Layer State ─────────────────────────────────────────────────────────────

export interface MapLayers {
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

export const DEFAULT_LAYERS: MapLayers = {
  satellites: false,
  earthquakes: true,
  wildfires: false,
  lightning: false,
  volcanoes: false,
  aurora: false,
  meteors: false,
  storms: false,
  iss: false,
};

// ─── Layer Definition ─────────────────────────────────────────────────────────

export interface LayerDefinition {
  key: keyof MapLayers;
  icon: string;
  label: string;
  color: string;     // CSS color for active state
  pollIntervalMs: number;
}
