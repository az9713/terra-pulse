import { cacheGet, cacheSet } from '@/utils/cache';
import type { LightningMarker } from '@/types';

const CACHE_KEY = 'lightning';
const CACHE_TTL = 30 * 60 * 1000; // 30 min — Open-Meteo updates hourly

// Global grid covering high-lightning regions (tropics, mid-lat storm tracks)
// [lat, lng] pairs — ~50 strategic points
const GRID: [number, number][] = [
  // Congo Basin — world's highest lightning density
  [0, 18], [3, 20], [-3, 22], [0, 25], [5, 15], [-5, 15],
  // Amazon Basin
  [-5, -60], [-10, -55], [-3, -65], [0, -50], [5, -55],
  // Maritime Continent (Indonesia/Malaysia)
  [-5, 105], [0, 105], [-3, 115], [-8, 115], [5, 100], [-5, 130],
  // Tropical Americas / Caribbean
  [10, -70], [15, -85], [20, -90], [10, -80], [5, -75],
  // South Asia (Bay of Bengal, India)
  [15, 80], [20, 85], [10, 78], [25, 90], [15, 73],
  // Southeast Asia
  [15, 100], [10, 105], [20, 105], [10, 110],
  // Tropical Africa
  [10, 30], [5, 35], [10, 25], [15, 38],
  // Sub-Saharan Africa
  [-10, 30], [-15, 25], [-20, 35], [0, 35],
  // Mid-latitude storm tracks
  [35, -95], [40, -95], [40, -85], [45, -90],  // US Great Plains
  [45, 15], [45, 25], [50, 15],                  // Europe
  [-30, -55], [-25, -50],                         // Southern Brazil
  [30, 100], [25, 115],                           // China
  [-20, 130], [-25, 130],                         // Australia
];

interface OpenMeteoEntry {
  latitude: number;
  longitude: number;
  current_weather?: { weathercode: number; time: string };
}

// Weather codes 95, 96, 99 = thunderstorm (WMO standard)
const THUNDERSTORM_CODES = new Set([95, 96, 99]);

export async function fetchLightning(): Promise<LightningMarker[]> {
  const cached = cacheGet<LightningMarker[]>(CACHE_KEY);
  if (cached) return cached;

  const lats = GRID.map(([lat]) => lat).join(',');
  const lons = GRID.map(([, lng]) => lng).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current_weather=true`;

  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error(`Open-Meteo ${resp.status}`);
  const json = await resp.json() as OpenMeteoEntry | OpenMeteoEntry[];

  const entries: OpenMeteoEntry[] = Array.isArray(json) ? json : [json];
  const now = Date.now();

  const markers: LightningMarker[] = entries
    .filter((e) => e.current_weather && THUNDERSTORM_CODES.has(e.current_weather.weathercode))
    .map((e) => ({
      _kind: 'lightning',
      _lat: e.latitude,
      _lng: e.longitude,
      timeMs: now,
    }));

  cacheSet(CACHE_KEY, markers, CACHE_TTL);
  return markers;
}
