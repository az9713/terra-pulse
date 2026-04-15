import { cacheGet, cacheSet } from '@/utils/cache';
import type { AuroraMarker } from '@/types';

const CACHE_KEY = 'aurora';
const CACHE_TTL = 30 * 60 * 1000;
const MIN_PROBABILITY = 1; // NOAA OVATION values are 0–10 scale; show anything active

// NOAA OVATION aurora forecast — JSON grid, CORS-friendly
const AURORA_URL = 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json';

interface OvationResponse {
  'Forecast Time': string;
  coordinates: [number, number, number][]; // [lng, lat, probability]
}

export async function fetchAurora(): Promise<AuroraMarker[]> {
  const cached = cacheGet<AuroraMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const resp = await fetch(AURORA_URL, { signal: AbortSignal.timeout(10_000) });
  if (!resp.ok) throw new Error(`NOAA OVATION ${resp.status}`);
  const json = await resp.json() as OvationResponse;

  const markers: AuroraMarker[] = json.coordinates
    .filter(([, , prob]) => prob >= MIN_PROBABILITY)
    .map(([lng, lat, prob]) => ({
      _kind: 'aurora',
      _lat: lat,
      _lng: lng,
      probability: prob,
    }));

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
