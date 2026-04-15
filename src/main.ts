import { GlobeApp } from '@/globe/GlobeApp';
import { LayerToggle } from '@/ui/LayerToggle';
import { EventPopup } from '@/ui/EventPopup';
import { DEFAULT_LAYERS } from '@/types';
import type { MapLayers } from '@/types';
import { LAYER_DEFINITIONS } from '@/config/layers';
import { startPollLoop } from '@/utils/poll';

// ─── Service imports ──────────────────────────────────────────────────────────
import { fetchSatellites, propagateSatellitesNow } from '@/services/satellites';
import { fetchEarthquakes } from '@/services/earthquakes';
import { fetchWildfires } from '@/services/wildfires';
import { fetchLightning } from '@/services/lightning';
import { fetchVolcanoes } from '@/services/volcanoes';
import { fetchAurora } from '@/services/aurora';
import { fetchMeteors } from '@/services/meteors';
import { fetchStorms } from '@/services/storms';
import { fetchIss, propagateIssNow } from '@/services/iss';

// ─── Init ─────────────────────────────────────────────────────────────────────

const globeContainer = document.getElementById('globe-container')!;
const toggleContainer = document.getElementById('layer-toggle')!;
const popupContainer  = document.getElementById('event-popup')!;
const loadingEl       = document.getElementById('loading')!;

const globe = new GlobeApp();
const popup = new EventPopup(popupContainer);

globe.init(globeContainer, (marker, x, y) => popup.show(marker, x, y));
loadingEl.style.display = 'none';

// ─── Service map ─────────────────────────────────────────────────────────────

type ServiceFn = () => Promise<void>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const makeLoader = (key: keyof MapLayers, fetchFn: () => Promise<any[]>): ServiceFn =>
  async () => globe.setData(key, await fetchFn());

const services: Record<keyof MapLayers, ServiceFn> = {
  satellites: makeLoader('satellites', fetchSatellites),
  earthquakes: makeLoader('earthquakes', fetchEarthquakes),
  wildfires:   makeLoader('wildfires',   fetchWildfires),
  lightning:   makeLoader('lightning',   fetchLightning),
  volcanoes:   makeLoader('volcanoes',   fetchVolcanoes),
  aurora:      makeLoader('aurora',      fetchAurora),
  meteors:     makeLoader('meteors',     fetchMeteors),
  storms:      makeLoader('storms',      fetchStorms),
  iss:         makeLoader('iss',         fetchIss),
};

// Active poll stop functions
const stoppers: Partial<Record<keyof MapLayers, () => void>> = {};

// ─── Live orbital animation (2s tick) ────────────────────────────────────────

let currentLayers: MapLayers = { ...DEFAULT_LAYERS };
let animationTimer: ReturnType<typeof setInterval> | null = null;

function tickOrbitalAnimation(): void {
  if (document.visibilityState === 'hidden') return;
  if (currentLayers.satellites) globe.setData('satellites', propagateSatellitesNow());
  if (currentLayers.iss) globe.setData('iss', propagateIssNow());
}

function syncAnimationTimer(layers: MapLayers): void {
  const needsAnim = layers.satellites || layers.iss;
  if (needsAnim && animationTimer === null) {
    animationTimer = setInterval(tickOrbitalAnimation, 2000);
  } else if (!needsAnim && animationTimer !== null) {
    clearInterval(animationTimer);
    animationTimer = null;
  }
}

// ─── Layer toggle handler ─────────────────────────────────────────────────────

function onLayersChanged(layers: MapLayers): void {
  currentLayers = { ...layers };
  syncAnimationTimer(layers);
  globe.setLayers(layers);

  for (const def of LAYER_DEFINITIONS) {
    const key = def.key;
    const wasActive = !!stoppers[key];
    const isActive  = layers[key];

    if (isActive && !wasActive) {
      // Start polling
      stoppers[key] = startPollLoop(services[key], { intervalMs: def.pollIntervalMs });
    } else if (!isActive && wasActive) {
      // Stop polling and clear data
      stoppers[key]?.();
      delete stoppers[key];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      globe.setData(key, [] as any);
    }
  }
}

// ─── Bootstrap default layers ─────────────────────────────────────────────────

new LayerToggle(toggleContainer, DEFAULT_LAYERS, onLayersChanged);
onLayersChanged(DEFAULT_LAYERS);
