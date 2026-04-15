import type { GlobeMarker } from '@/types';

export class EventPopup {
  private el: HTMLElement;

  constructor(container: HTMLElement) {
    this.el = container;
    this.el.style.cssText = `
      position: absolute;
      z-index: 20;
      display: none;
      min-width: 200px;
      max-width: 280px;
      background: rgba(0,0,0,0.85);
      border: 1px solid rgba(255,255,255,0.15);
      border-radius: 8px;
      padding: 12px 14px;
      color: #fff;
      font-size: 12px;
      line-height: 1.6;
      backdrop-filter: blur(8px);
      pointer-events: auto;
      box-shadow: 0 4px 24px rgba(0,0,0,0.6);
    `;

    document.addEventListener('click', (e) => {
      if (!this.el.contains(e.target as Node)) this.hide();
    });
  }

  show(marker: GlobeMarker, x: number, y: number): void {
    this.el.innerHTML = this.buildContent(marker);
    this.el.style.display = 'block';

    // Position near click, nudge away from edges
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = x + 220 > vw ? x - 230 : x + 12;
    const top  = y + 200 > vh ? y - 160 : y + 12;
    this.el.style.left = `${left}px`;
    this.el.style.top  = `${top}px`;
  }

  hide(): void {
    this.el.style.display = 'none';
  }

  private buildContent(m: GlobeMarker): string {
    const coord = `${m._lat.toFixed(2)}°, ${m._lng.toFixed(2)}°`;
    switch (m._kind) {
      case 'satellite':
        return card('🛰️ Satellite', [
          ['Name', m.name],
          ['NORAD ID', m.noradId],
          ['Altitude', `${m.alt.toFixed(0)} km`],
          ['Type', m.type],
          ['Position', coord],
        ]);
      case 'earthquake':
        return card('🌍 Earthquake', [
          ['Magnitude', `M${m.magnitude.toFixed(1)}`],
          ['Location', m.place],
          ['Depth', `${m.depth.toFixed(1)} km`],
          ['Time', new Date(m.timeMs).toUTCString()],
          ['Position', coord],
        ]);
      case 'wildfire':
        return card('🔥 Wildfire', [
          ['Brightness', `${m.brightness.toFixed(0)} K`],
          ['FRP', `${m.frp.toFixed(1)} MW`],
          ['Confidence', `${m.confidence}%`],
          ['Date', m.acqDate],
          ['Position', coord],
        ]);
      case 'lightning':
        return card('⚡ Lightning', [
          ['Time', new Date(m.timeMs).toUTCString()],
          ['Position', coord],
        ]);
      case 'volcano':
        return card('🌋 Volcano', [
          ['Name', m.name],
          ['Alert Level', m.alertLevel.toUpperCase()],
          ['Country', m.country],
          ['Last Activity', m.lastActivity],
          ['Position', coord],
        ]);
      case 'aurora':
        return card('🌌 Aurora', [
          ['Probability', `${m.probability}%`],
          ['Position', coord],
        ]);
      case 'meteor':
        return card('☄️ Fireball', [
          ['Name', m.name],
          ['Magnitude', String(m.magnitude)],
          ['Date', m.date],
          ['Position', coord],
        ]);
      case 'storm':
        return card('🌀 Storm', [
          ['Name', m.name],
          ['Category', m.category === 0 ? 'Tropical Storm' : `Hurricane Cat ${m.category}`],
          ['Wind Speed', `${m.windKph} kph`],
          ['Basin', m.basin],
          ['Position', coord],
        ]);
      case 'iss':
        return card('🚀 ISS', [
          ['Altitude', `${m.alt.toFixed(0)} km`],
          ['Velocity', `${m.velocity.toFixed(2)} km/s`],
          ['Position', coord],
        ]);
    }
  }
}

function card(title: string, rows: [string, string][]): string {
  const rowsHtml = rows.map(([k, v]) =>
    `<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(255,255,255,0.06);padding:3px 0">
      <span style="color:rgba(255,255,255,0.45);white-space:nowrap">${k}</span>
      <span style="text-align:right;color:#fff;font-weight:500">${v}</span>
    </div>`
  ).join('');

  return `
    <div style="font-weight:700;font-size:13px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.15)">${title}</div>
    ${rowsHtml}
  `;
}
