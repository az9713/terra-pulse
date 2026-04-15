import type { LayerDefinition } from '@/types';

export const LAYER_DEFINITIONS: LayerDefinition[] = [
  {
    key: 'satellites',
    icon: '🛰️',
    label: 'Satellites',
    color: '#00d4ff',
    pollIntervalMs: 10 * 60 * 1000,
  },
  {
    key: 'earthquakes',
    icon: '🌍',
    label: 'Earthquakes',
    color: '#ff8c00',
    pollIntervalMs: 5 * 60 * 1000,
  },
  {
    key: 'wildfires',
    icon: '🔥',
    label: 'Wildfires',
    color: '#ff3300',
    pollIntervalMs: 30 * 60 * 1000,
  },
  {
    key: 'lightning',
    icon: '⚡',
    label: 'Lightning',
    color: '#ffe000',
    pollIntervalMs: 30 * 1000,
  },
  {
    key: 'volcanoes',
    icon: '🌋',
    label: 'Volcanoes',
    color: '#ff4500',
    pollIntervalMs: 60 * 60 * 1000,
  },
  {
    key: 'aurora',
    icon: '🌌',
    label: 'Aurora',
    color: '#00ff88',
    pollIntervalMs: 30 * 60 * 1000,
  },
  {
    key: 'meteors',
    icon: '☄️',
    label: 'Meteors',
    color: '#ff44ff',
    pollIntervalMs: 60 * 60 * 1000,
  },
  {
    key: 'storms',
    icon: '🌀',
    label: 'Storms',
    color: '#aa88ff',
    pollIntervalMs: 10 * 60 * 1000,
  },
  {
    key: 'iss',
    icon: '🚀',
    label: 'ISS',
    color: '#ff66ff',
    pollIntervalMs: 10 * 60 * 1000,
  },
];

export const LAYER_MAP = new Map(LAYER_DEFINITIONS.map((d) => [d.key, d]));
