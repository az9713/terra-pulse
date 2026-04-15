import { cacheGet, cacheSet } from '@/utils/cache';
import type { VolcanoMarker } from '@/types';

const CACHE_KEY = 'volcanoes';
const CACHE_TTL = 60 * 60 * 1000;

// NASA EONET v3 — volcano events, no API key required, CORS-friendly
const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&limit=50&status=open';

interface EonetGeometry {
  type: string;
  coordinates: [number, number];
  date: string;
}

interface EonetEvent {
  id: string;
  title: string;
  geometry: EonetGeometry[];
}

interface EonetResponse {
  events: EonetEvent[];
}

export async function fetchVolcanoes(): Promise<VolcanoMarker[]> {
  const cached = cacheGet<VolcanoMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const resp = await fetch(EONET_URL, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error(`EONET volcanoes ${resp.status}`);
  const json = await resp.json() as EonetResponse;

  const markers: VolcanoMarker[] = [];
  for (const event of json.events) {
    const geo = event.geometry[event.geometry.length - 1];
    if (!geo?.coordinates) continue;
    const [lng, lat] = geo.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    markers.push({
      _kind: 'volcano',
      _lat: lat,
      _lng: lng,
      name: event.title,
      alertLevel: 'unknown',   // EONET doesn't expose alert level
      country: '',
      lastActivity: geo.date?.slice(0, 10) ?? '',
    });
  }

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
