# Prerequisites

Everything you need before running Omni-Eyes.

---

### Node.js 18+

```bash
node --version
# should print v18.x.x or higher
```

Install: [nodejs.org/download](https://nodejs.org/download)

### npm 9+ (bundled with Node.js)

```bash
npm --version
# should print 9.x.x or higher
```

### Git

```bash
git --version
```

Install: [git-scm.com](https://git-scm.com)

---

## No API keys required

All nine data sources used by Omni-Eyes are free and keyless:

| Layer | API | Auth |
|-------|-----|------|
| Satellites | tle.ivanstanojevic.me | None |
| ISS | tle.ivanstanojevic.me | None |
| Earthquakes | USGS GeoJSON | None |
| Wildfires | NASA EONET v3 | None |
| Volcanoes | NASA EONET v3 | None |
| Lightning | Open-Meteo | None |
| Aurora | NOAA OVATION | None |
| Meteors | NASA JPL CNEOS Fireball | None |
| Storms | NOAA NHC | None |

> **Note:** NOAA NHC (storms) returns an empty list outside of Atlantic hurricane season (June–November). This is expected — not a bug.

---

## Browser requirements

Omni-Eyes uses WebGL for 3D rendering. Any modern desktop browser works:

| Browser | Minimum version |
|---------|----------------|
| Chrome | 90+ |
| Firefox | 90+ |
| Edge | 90+ |
| Safari | 15+ |

WebGL must be enabled. Verify at [webglreport.com](https://webglreport.com).

---

## Hardware

A discrete GPU is not required, but helps. On integrated graphics, limiting active layers to 3 or fewer maintains 60 fps. The performance budget caps `pointsData` at 5,000 objects.
