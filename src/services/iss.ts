import { twoline2satrec, propagate, eciToGeodetic, gstime, degreesLat, degreesLong } from 'satellite.js';
import { cacheGet, cacheSet } from '@/utils/cache';
import type { IssMarker } from '@/types';

const CACHE_KEY = 'iss-tle';
const CACHE_TTL = 10 * 60 * 1000;
const TRAIL_MINUTES = 15;

// tle.ivanstanojevic.me — ISS NORAD ID 25544
const ISS_URL = 'https://tle.ivanstanojevic.me/api/tle/25544';

interface TleEntry {
  satelliteId: number;
  name: string;
  line1: string;
  line2: string;
}

let cachedSatrec: ReturnType<typeof twoline2satrec> | null = null;

async function getIssSatrec(): Promise<ReturnType<typeof twoline2satrec> | null> {
  const cached = cacheGet<{ tle1: string; tle2: string }>(CACHE_KEY);
  if (cached) {
    return twoline2satrec(cached.tle1, cached.tle2);
  }

  const resp = await fetch(ISS_URL, { signal: AbortSignal.timeout(10_000) });
  if (!resp.ok) throw new Error(`TLE API ISS ${resp.status}`);
  const data = await resp.json() as TleEntry;

  if (!data.line1 || !data.line2) throw new Error('ISS TLE missing');
  cacheSet(CACHE_KEY, { tle1: data.line1, tle2: data.line2 }, CACHE_TTL);
  return twoline2satrec(data.line1, data.line2);
}

function computeIss(satrec: ReturnType<typeof twoline2satrec>): IssMarker[] {
  const now = new Date();
  const gmst = gstime(now);
  const pv = propagate(satrec, now);
  if (!pv?.position || typeof pv.position === 'boolean') return [];

  const geo = eciToGeodetic(pv.position, gmst);
  const lat = degreesLat(geo.latitude);
  const lng = degreesLong(geo.longitude);
  const alt = geo.height;

  const vel = pv.velocity && typeof pv.velocity !== 'boolean'
    ? Math.sqrt(pv.velocity.x ** 2 + pv.velocity.y ** 2 + pv.velocity.z ** 2)
    : 7.7;

  // Trail: current position + past TRAIL_MINUTES points at 1-min intervals
  const trail: [number, number, number][] = [
    [lng, lat, alt],
  ];
  for (let t = 1; t <= TRAIL_MINUTES; t++) {
    const past = new Date(now.getTime() - t * 60_000);
    const pgmst = gstime(past);
    const ppv = propagate(satrec, past);
    if (!ppv?.position || typeof ppv.position === 'boolean') continue;
    const pgeo = eciToGeodetic(ppv.position, pgmst);
    trail.push([degreesLong(pgeo.longitude), degreesLat(pgeo.latitude), pgeo.height]);
  }

  return [{ _kind: 'iss', _lat: lat, _lng: lng, alt, velocity: vel, trail }];
}

export async function fetchIss(): Promise<IssMarker[]> {
  const satrec = cachedSatrec ?? (cachedSatrec = await getIssSatrec());
  if (!satrec) return [];
  return computeIss(satrec);
}

/** Sync re-propagation using cached TLE — no network, call every few seconds. */
export function propagateIssNow(): IssMarker[] {
  return cachedSatrec ? computeIss(cachedSatrec) : [];
}
