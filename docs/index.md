# Omni-Eyes

A full-screen 3D globe that visualises nine live planetary data layers — satellites, earthquakes, wildfires, lightning, volcanoes, aurora, meteors, storms, and the ISS — updated in real time from public APIs with no backend required.

---

## Documentation

| Section | What's inside |
|---------|--------------|
| [Overview](overview/what-is-this.md) | Mental model, architecture, what the system does |
| [Key concepts](overview/key-concepts.md) | Glossary of every term used in these docs |
| [Prerequisites](getting-started/prerequisites.md) | What you need before running the project |
| [Quickstart](getting-started/quickstart.md) | Running the app in under five minutes |
| [Globe rendering](concepts/globe-rendering.md) | How globe.gl, THREE.js, and the four render layers work |
| [Data layers](concepts/data-layers.md) | Deep dive into all nine data layers, APIs, and visual encoding |
| [Orbital propagation](concepts/orbital-propagation.md) | How TLE data and satellite.js drive live satellite and ISS motion |
| [Layer system](concepts/layer-system.md) | Toggle UI, poll loop, layer lifecycle |
| [Caching](concepts/caching.md) | Two-tier memory + localStorage cache |
| [Data sources reference](reference/data-sources.md) | Every external API: endpoint, auth, CORS status, update frequency |
| [Type system reference](reference/type-system.md) | GlobeMarker discriminated union and all interfaces |
| [Configuration reference](reference/configuration.md) | Vite config, proxy rules, layer definitions |
| [System design](architecture/system-design.md) | Architecture diagram, component breakdown, data flows |
| [ADRs](architecture/adr/) | Why non-obvious decisions were made |
| [Troubleshooting](troubleshooting/common-issues.md) | The most common failures and how to fix them |

> **New here?** Start with [what is this](overview/what-is-this.md), then [quickstart](getting-started/quickstart.md).
