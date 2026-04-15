import { cacheGet, cacheSet } from '@/utils/cache';
import type { EarthquakeMarker } from '@/types';

const CACHE_KEY = 'earthquakes';
const CACHE_TTL = 5 * 60 * 1000;
const MIN_MAGNITUDE = 2.5;

// USGS GeoJSON feeds — no CORS issues, public domain
const FEEDS = [
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson',
];

interface UsgsFeature {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    depth?: number;
  };
  geometry: {
    coordinates: [number, number, number]; // [lng, lat, depth]
  };
}

interface UsgsResponse {
  features: UsgsFeature[];
}

export async function fetchEarthquakes(): Promise<EarthquakeMarker[]> {
  const cached = cacheGet<EarthquakeMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const responses = await Promise.allSettled(
    FEEDS.map((url) => fetch(url, { signal: AbortSignal.timeout(10_000) }).then((r) => r.json() as Promise<UsgsResponse>))
  );

  const seen = new Set<string>();
  const markers: EarthquakeMarker[] = [];

  for (const result of responses) {
    if (result.status !== 'fulfilled') continue;
    for (const f of result.value.features) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);

      const [lng, lat, depth] = f.geometry.coordinates;
      const mag = f.properties.mag ?? 0;
      if (mag < MIN_MAGNITUDE) continue;

      markers.push({
        _kind: 'earthquake',
        _lat: lat,
        _lng: lng,
        id: f.id,
        magnitude: mag,
        place: f.properties.place ?? 'Unknown',
        timeMs: f.properties.time,
        depth: depth ?? 0,
      });
    }
  }

  // Sort by magnitude descending
  markers.sort((a, b) => b.magnitude - a.magnitude);

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
