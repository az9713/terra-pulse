import { cacheGet, cacheSet } from '@/utils/cache';
import type { MeteorMarker } from '@/types';

const CACHE_KEY = 'meteors';
const CACHE_TTL = 60 * 60 * 1000;

// NASA JPL CNEOS Fireball Data API — no key required, via Vite proxy
// Proxy: /proxy/jpl → https://ssd-api.jpl.nasa.gov
const JPL_URL = '/proxy/jpl/fireball.api?limit=100';

interface JplResponse {
  count: string;
  fields: string[];
  data: (string | null)[][];
}

export async function fetchMeteors(): Promise<MeteorMarker[]> {
  const cached = cacheGet<MeteorMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const resp = await fetch(JPL_URL, { signal: AbortSignal.timeout(10_000) });
  if (!resp.ok) throw new Error(`JPL Fireball ${resp.status}`);
  const json = await resp.json() as JplResponse;

  // Field order from API: date, energy, impact-e, lat, lat-dir, lon, lon-dir, alt, vel, vel-comp, total-vel
  const fields = json.fields ?? [];
  const iDate  = fields.indexOf('date');
  const iLat   = fields.indexOf('lat');
  const iLatD  = fields.indexOf('lat-dir');
  const iLon   = fields.indexOf('lon');
  const iLonD  = fields.indexOf('lon-dir');
  const iEnergy = fields.indexOf('energy');

  const markers: MeteorMarker[] = [];

  for (const row of json.data ?? []) {
    const latRaw = parseFloat(String(row[iLat] ?? ''));
    const lonRaw = parseFloat(String(row[iLon] ?? ''));
    if (!Number.isFinite(latRaw) || !Number.isFinite(lonRaw)) continue;

    const latDir = String(row[iLatD] ?? '').toUpperCase();
    const lonDir = String(row[iLonD] ?? '').toUpperCase();
    const lat = latDir === 'S' ? -latRaw : latRaw;
    const lng = lonDir === 'W' ? -lonRaw : lonRaw;

    const date  = String(row[iDate] ?? '');
    const energy = parseFloat(String(row[iEnergy] ?? '0')) || 0;

    markers.push({
      _kind: 'meteor',
      _lat: lat,
      _lng: lng,
      name: `Fireball ${date.slice(0, 10)}`,
      magnitude: energy,   // total optical radiated energy (10^10 J)
      date,
      description: `Energy: ${energy} × 10¹⁰ J`,
    });
  }

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
