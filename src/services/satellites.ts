import { twoline2satrec, propagate, eciToGeodetic, gstime, degreesLat, degreesLong } from 'satellite.js';
import type { SatRec } from 'satellite.js';
import { cacheGet, cacheSet } from '@/utils/cache';
import type { SatelliteMarker } from '@/types';

const CACHE_KEY = 'satellites-tle';
const CACHE_TTL = 10 * 60 * 1000;
const MAX_SHOWN = 300;

// tle.ivanstanojevic.me — CORS-friendly public TLE API, max page-size=100
const TLE_BASE = 'https://tle.ivanstanojevic.me/api/tle/?page-size=100';

interface TleEntry {
  satelliteId: number;
  name: string;
  line1: string;
  line2: string;
}

interface TleListResponse {
  member: TleEntry[];
}

interface SatRecEntry {
  satrec: SatRec;
  name: string;
  noradId: string;
}

let satRecs: SatRecEntry[] = [];

async function loadTLEs(): Promise<void> {
  const cached = cacheGet<SatRecEntry[]>(CACHE_KEY);
  if (cached) { satRecs = cached; return; }

  const pages = await Promise.all([1, 2, 3].map(p =>
    fetch(`${TLE_BASE}&page=${p}`, { signal: AbortSignal.timeout(15_000) })
      .then(r => r.ok ? r.json() as Promise<TleListResponse> : Promise.reject(new Error(`TLE API p${p} ${r.status}`)))
  ));
  const allItems = pages.flatMap(p => p.member ?? []);

  const entries: SatRecEntry[] = [];
  for (const item of allItems) {
    if (!item.line1 || !item.line2) continue;
    try {
      const satrec = twoline2satrec(item.line1, item.line2);
      entries.push({ satrec, name: item.name, noradId: String(item.satelliteId) });
    } catch { /* skip bad TLEs */ }
  }

  satRecs = entries;
  cacheSet(CACHE_KEY, entries, CACHE_TTL);
}

function propagateNow(): SatelliteMarker[] {
  const now = new Date();
  const gmst = gstime(now);
  const markers: SatelliteMarker[] = [];

  for (const { satrec, name, noradId } of satRecs) {
    try {
      // Current position
      const pv = propagate(satrec, now);
      if (!pv?.position || typeof pv.position === 'boolean') continue;

      const geo = eciToGeodetic(pv.position, gmst);
      const lat = degreesLat(geo.latitude);
      const lng = degreesLong(geo.longitude);
      const alt = geo.height; // km

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const trail: [number, number, number][] = [];

      markers.push({ _kind: 'satellite', _lat: lat, _lng: lng, name, noradId, alt, type: 'Satellite', trail });

      if (markers.length >= MAX_SHOWN) break;
    } catch { /* skip */ }
  }

  return markers;
}

export async function fetchSatellites(): Promise<SatelliteMarker[]> {
  await loadTLEs();
  return propagateNow();
}

/** Sync re-propagation using cached TLEs — no network, call every few seconds. */
export function propagateSatellitesNow(): SatelliteMarker[] {
  return satRecs.length ? propagateNow() : [];
}
