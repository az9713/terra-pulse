import { cacheGet, cacheSet } from '@/utils/cache';
import type { WildfireMarker } from '@/types';

const CACHE_KEY = 'wildfires';
const CACHE_TTL = 30 * 60 * 1000;

// NASA EONET v3 — wildfire events, no API key required, CORS-friendly
const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&limit=100&status=open';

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

export async function fetchWildfires(): Promise<WildfireMarker[]> {
  const cached = cacheGet<WildfireMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const resp = await fetch(EONET_URL, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error(`EONET ${resp.status}`);
  const json = await resp.json() as EonetResponse;

  const markers: WildfireMarker[] = [];
  for (const event of json.events) {
    // Use the most recent geometry point
    const geo = event.geometry[event.geometry.length - 1];
    if (!geo?.coordinates) continue;
    const [lng, lat] = geo.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    markers.push({
      _kind: 'wildfire',
      _lat: lat,
      _lng: lng,
      brightness: 350,   // EONET doesn't provide FRP/brightness — use defaults
      frp: 50,
      confidence: 80,
      acqDate: geo.date?.slice(0, 10) ?? '',
    });
  }

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
