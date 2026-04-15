import Globe from 'globe.gl';
import * as THREE from 'three';
import type {
  GlobeMarker,
  MapLayers,
  EarthquakeMarker,
  IssMarker,
} from '@/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type GlobeInstance = any;

const PERFORMANCE_BUDGET = 5000;

export type MarkerClickHandler = (marker: GlobeMarker, x: number, y: number) => void;

// ─── Point representation for pointsData layer ───────────────────────────────

interface GlobePoint {
  _marker: GlobeMarker;
  lat: number;
  lng: number;
  alt: number;
  color: string;
  radius: number;
}

function markerToPoint(m: GlobeMarker): GlobePoint {
  const base = { _marker: m, lat: m._lat, lng: m._lng };
  switch (m._kind) {
    case 'satellite':
      return { ...base, alt: 0.005, color: '#00d4ff', radius: 0.15 };
    case 'earthquake':
      return { ...base, alt: 0.005, color: eqColor(m.magnitude), radius: Math.max(0.4, m.magnitude * 0.4) };
    case 'wildfire':
      return { ...base, alt: 0.005, color: `rgba(255,${Math.max(0, 80 - m.frp / 5)},0,0.85)`, radius: Math.max(0.3, Math.min(1.0, m.frp / 100)) };
    case 'lightning':
      return { ...base, alt: 0.005, color: '#ffe000', radius: 0.35 };
    case 'volcano':
      return { ...base, alt: 0.005, color: '#ff2200', radius: 0.5 };
    case 'aurora':
      return { ...base, alt: 0.01, color: `rgba(0,255,136,${Math.min(1, m.probability / 10)})`, radius: 0.5 };
    case 'meteor':
      return { ...base, alt: 0.01, color: '#ff44ff', radius: Math.max(0.8, Math.min(1.8, m.magnitude / 8)) };
    case 'storm': {
      const sc = ['#aaaaff', '#ffaa00', '#ff6600', '#ff3300', '#cc0000', '#880000'];
      return { ...base, alt: 0.005, color: sc[Math.min(m.category, 5)], radius: 0.5 + m.category * 0.2 };
    }
    case 'iss':
      return { ...base, alt: 0.005, color: '#ff66ff', radius: 0.3 }; // fallback only
  }
}

function eqColor(mag: number): string {
  if (mag >= 7) return '#ff0000';
  if (mag >= 6) return '#ff4400';
  if (mag >= 5) return '#ff8800';
  if (mag >= 4) return '#ffbb00';
  return '#ff8c00';
}

export class GlobeApp {
  private globe: GlobeInstance | null = null;
  private layers: MapLayers = {
    satellites: false, earthquakes: false, wildfires: false,
    lightning: false, volcanoes: false, aurora: false,
    meteors: false, storms: false, iss: false,
  };

  private data: {
    satellites: GlobeMarker[]; earthquakes: GlobeMarker[];
    wildfires: GlobeMarker[]; lightning: GlobeMarker[];
    volcanoes: GlobeMarker[]; aurora: GlobeMarker[];
    meteors: GlobeMarker[]; storms: GlobeMarker[];
    iss: GlobeMarker[];
  } = {
    satellites: [], earthquakes: [], wildfires: [], lightning: [],
    volcanoes: [], aurora: [], meteors: [], storms: [], iss: [],
  };

  private flushPending = false;
  private onMarkerClick: MarkerClickHandler | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  init(container: HTMLElement, onMarkerClick: MarkerClickHandler): void {
    this.onMarkerClick = onMarkerClick;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.globe = (Globe as any)()(container);

    // ── Core globe appearance ──────────────────────────────────────────────
    this.globe
      .globeImageUrl('//unpkg.com/three-globe/example/img/earth-night.jpg')
      .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
      .backgroundImageUrl('//unpkg.com/three-globe/example/img/night-sky.png')
      .atmosphereColor('rgba(63,201,255,0.3)')
      .atmosphereAltitude(0.15);

    // ── Points layer (all marker data — WebGL, no htmlElement crash) ──────
    this.globe
      .pointsData([])
      .pointLat('lat')
      .pointLng('lng')
      .pointAltitude('alt')
      .pointColor('color')
      .pointRadius('radius')
      .pointsMerge(false)
      .onPointClick((pt: GlobePoint, ev: MouseEvent) => {
        this.onMarkerClick?.(pt._marker, ev.clientX, ev.clientY);
      });

    // ── Rings layer (earthquake/storm pulses) ─────────────────────────────
    this.globe
      .ringsData([])
      .ringLat('lat')
      .ringLng('lng')
      .ringColor('color')
      .ringMaxRadius('radius')
      .ringPropagationSpeed(2)
      .ringRepeatPeriod(1000);

    // ── Objects layer (satellites + ISS as spheres at orbital altitude) ───
    const satGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const satMat = new THREE.MeshLambertMaterial({ color: 0x00d4ff });
    const issGeo = new THREE.SphereGeometry(0.7, 16, 16);
    const issMat = new THREE.MeshLambertMaterial({ color: 0xff66ff, emissive: 0x661133 });

    this.globe
      .objectsData([])
      .objectLat('lat')
      .objectLng('lng')
      .objectAltitude('alt')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .objectThreeObject((d: any) =>
        d._kind === 'iss'
          ? new THREE.Mesh(issGeo, issMat)
          : new THREE.Mesh(satGeo, satMat)
      )
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .onObjectClick((obj: any, ev: MouseEvent) => {
        this.onMarkerClick?.(obj._marker, ev.clientX, ev.clientY);
      });

    // ── Paths layer (ISS trail) ───────────────────────────────────────────
    this.globe
      .pathsData([])
      .pathPoints('coords')
      .pathPointLat((p: number[]) => p[1])
      .pathPointLng((p: number[]) => p[0])
      .pathPointAlt((p: number[]) => (p[2] ?? 0) / 6371)
      .pathColor('color')
      .pathStroke(0.4)
      .pathDashLength(0.4)
      .pathDashGap(0.2)
      .pathDashAnimateTime(3000);

    // ── Auto-rotate ───────────────────────────────────────────────────────
    this.globe.controls().autoRotate = true;
    this.globe.controls().autoRotateSpeed = 0.3;

    container.addEventListener('pointerdown', () => this.pauseRotate());
    container.addEventListener('wheel', () => this.pauseRotate());

    const ro = new ResizeObserver(() => {
      this.globe.width(container.clientWidth);
      this.globe.height(container.clientHeight);
    });
    ro.observe(container);
  }

  setLayers(layers: MapLayers): void {
    this.layers = { ...layers };
    this.scheduleFlush();
  }

  setData<K extends keyof typeof this.data>(
    kind: K,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    items: any[],
  ): void {
    this.data[kind] = items;
    this.scheduleFlush();
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private scheduleFlush(): void {
    if (this.flushPending) return;
    this.flushPending = true;
    requestAnimationFrame(() => {
      this.flushPending = false;
      this.flushPoints();
      this.flushRings();
      this.flushPaths();
      this.flushObjects();
    });
  }

  private flushPoints(): void {
    if (!this.globe) return;
    const points: GlobePoint[] = [];

    const add = (markers: GlobeMarker[]) => {
      for (const m of markers) points.push(markerToPoint(m));
    };

    // satellites + ISS rendered via objectsData (spheres at orbital altitude)

    if (this.layers.earthquakes) add(this.data.earthquakes);
    if (this.layers.wildfires) add(this.data.wildfires);
    if (this.layers.lightning) add(this.data.lightning);
    if (this.layers.volcanoes) add(this.data.volcanoes);
    if (this.layers.aurora) add(this.data.aurora);
    if (this.layers.meteors) add(this.data.meteors);
    if (this.layers.storms) add(this.data.storms);
    // ISS rendered via objectsData (sphere at orbital altitude), not pointsData

    const capped = points.length > PERFORMANCE_BUDGET
      ? points.slice(0, PERFORMANCE_BUDGET)
      : points;

    this.globe.pointsData(capped);
  }

  private flushRings(): void {
    if (!this.globe) return;
    const rings: object[] = [];

    if (this.layers.earthquakes) {
      for (const m of this.data.earthquakes) {
        const eq = m as EarthquakeMarker;
        rings.push({
          lat: eq._lat,
          lng: eq._lng,
          radius: Math.max(1, eq.magnitude * 1.5),
          color: (t: number) => `rgba(255,140,0,${(1 - t) * 0.8})`,
        });
      }
    }

    if (this.layers.storms) {
      for (const m of this.data.storms) {
        rings.push({
          lat: m._lat,
          lng: m._lng,
          radius: 3,
          color: (t: number) => `rgba(170,136,255,${(1 - t) * 0.6})`,
        });
      }
    }

    if (this.layers.meteors) {
      for (const m of this.data.meteors) {
        rings.push({
          lat: m._lat,
          lng: m._lng,
          radius: 2,
          color: (t: number) => `rgba(255,68,255,${(1 - t) * 0.7})`,
        });
      }
    }

    if (this.layers.iss) {
      for (const m of this.data.iss) {
        rings.push({
          lat: m._lat,
          lng: m._lng,
          radius: 4,
          color: (t: number) => `rgba(255,102,255,${(1 - t) * 0.9})`,
        });
      }
    }

    this.globe.ringsData(rings);
  }

  private flushPaths(): void {
    if (!this.globe) return;
    const paths: object[] = [];

    // Satellite orbital rings handled via pointsData dots (no paths — avoids globe.gl rendering artifacts)

    if (this.layers.iss) {
      for (const m of this.data.iss) {
        const iss = m as import('@/types').IssMarker;
        if (iss.trail.length >= 2) {
          paths.push({ coords: iss.trail, color: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.9)'] });
        }
      }
    }

    this.globe.pathsData(paths);
  }

  private flushObjects(): void {
    if (!this.globe) return;
    const objects: object[] = [];

    if (this.layers.satellites) {
      for (const m of this.data.satellites) {
        const sat = m as import('@/types').SatelliteMarker;
        // Cap display at 0.5 earth radii so GEO doesn't float too far out
        objects.push({ lat: sat._lat, lng: sat._lng, alt: Math.min(sat.alt / 6371, 0.5), _kind: 'satellite', _marker: sat });
      }
    }

    if (this.layers.iss) {
      for (const m of this.data.iss) {
        const iss = m as IssMarker;
        objects.push({ lat: iss._lat, lng: iss._lng, alt: iss.alt / 6371, _kind: 'iss', _marker: iss });
      }
    }

    this.globe.objectsData(objects);
  }

  private pauseRotate(): void {
    if (this.globe) this.globe.controls().autoRotate = false;
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.globe) this.globe.controls().autoRotate = true;
    }, 5000);
  }
}

// ─── CSS Animations ───────────────────────────────────────────────────────────

const style = document.createElement('style');
style.textContent = `
  /* Globe.gl point tooltip override */
  .globe-tooltip { display: none !important; }
`;
document.head.appendChild(style);
