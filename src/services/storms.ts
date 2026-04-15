import { cacheGet, cacheSet } from '@/utils/cache';
import type { StormMarker } from '@/types';

const CACHE_KEY = 'storms';
const CACHE_TTL = 10 * 60 * 1000;

// NOAA NHC active storms JSON (via proxy)
const NHC_URL = '/proxy/nhc/CurrentStorms/currentstorms.json';

interface NhcStorm {
  id: string;
  name: string;
  basin: string;
  classification: string;
  intensity: string;     // max wind in knots
  latitude: string;
  longitude: string;
  movement?: string;
}

interface NhcResponse {
  activeStorms?: NhcStorm[];
  activeStormList?: NhcStorm[];
}

// Saffir-Simpson category from wind speed in knots
function stormCategory(windKnots: number): number {
  if (windKnots >= 137) return 5;
  if (windKnots >= 113) return 4;
  if (windKnots >= 96)  return 3;
  if (windKnots >= 83)  return 2;
  if (windKnots >= 64)  return 1;
  return 0; // tropical storm
}

function parseCoord(s: string): number {
  const match = s.match(/([\d.]+)\s*([NSEW])/i);
  if (!match) return parseFloat(s);
  const val = parseFloat(match[1]);
  const dir = match[2].toUpperCase();
  return (dir === 'S' || dir === 'W') ? -val : val;
}

export async function fetchStorms(): Promise<StormMarker[]> {
  const cached = cacheGet<StormMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const resp = await fetch(NHC_URL, { signal: AbortSignal.timeout(10_000) });
  if (!resp.ok) throw new Error(`NHC ${resp.status}`);
  const json = await resp.json() as NhcResponse;

  const storms: NhcStorm[] = json.activeStorms ?? json.activeStormList ?? [];
  const markers: StormMarker[] = [];

  for (const s of storms) {
    const lat = parseCoord(s.latitude);
    const lng = parseCoord(s.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const windKnots = parseFloat(s.intensity) || 0;
    const windKph   = Math.round(windKnots * 1.852);
    const category  = stormCategory(windKnots);

    markers.push({
      _kind: 'storm',
      _lat: lat,
      _lng: lng,
      id: s.id,
      name: s.name,
      category,
      windKph,
      basin: s.basin ?? '',
    });
  }

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
