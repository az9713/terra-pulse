import type { MapLayers } from '@/types';
import { LAYER_DEFINITIONS } from '@/config/layers';

type ToggleCallback = (layers: MapLayers) => void;

export class LayerToggle {
  private container: HTMLElement;
  private layers: MapLayers;
  private onChange: ToggleCallback;

  constructor(container: HTMLElement, initial: MapLayers, onChange: ToggleCallback) {
    this.container = container;
    this.layers = { ...initial };
    this.onChange = onChange;
    this.render();
  }

  private render(): void {
    this.container.innerHTML = '';

    // Title
    const title = document.createElement('div');
    title.textContent = 'OMNI-EYES';
    title.style.cssText = `
      color: rgba(255,255,255,0.5);
      font-size: 9px;
      letter-spacing: 3px;
      text-transform: uppercase;
      padding: 4px 2px;
      margin-bottom: 4px;
      font-weight: 600;
    `;
    this.container.appendChild(title);

    for (const def of LAYER_DEFINITIONS) {
      const btn = document.createElement('button');
      const active = this.layers[def.key];

      btn.style.cssText = `
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 10px;
        background: ${active ? `rgba(${this.hexToRgb(def.color)},0.15)` : 'rgba(0,0,0,0.4)'};
        border: 1px solid ${active ? def.color : 'rgba(255,255,255,0.1)'};
        border-radius: 6px;
        cursor: pointer;
        color: ${active ? def.color : 'rgba(255,255,255,0.35)'};
        font-size: 12px;
        width: 140px;
        text-align: left;
        transition: all 0.2s;
        backdrop-filter: blur(4px);
      `;

      const icon = document.createElement('span');
      icon.style.fontSize = '14px';
      icon.textContent = def.icon;

      const label = document.createElement('span');
      label.style.cssText = `font-size: 11px; letter-spacing: 0.5px; font-weight: ${active ? '600' : '400'}`;
      label.textContent = def.label.toUpperCase();

      btn.appendChild(icon);
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        this.layers = { ...this.layers, [def.key]: !this.layers[def.key] };
        this.onChange(this.layers);
        this.render();
      });

      btn.addEventListener('mouseenter', () => {
        if (!this.layers[def.key]) {
          btn.style.background = 'rgba(255,255,255,0.08)';
          btn.style.borderColor = 'rgba(255,255,255,0.25)';
          btn.style.color = 'rgba(255,255,255,0.7)';
        }
      });
      btn.addEventListener('mouseleave', () => {
        if (!this.layers[def.key]) {
          btn.style.background = 'rgba(0,0,0,0.4)';
          btn.style.borderColor = 'rgba(255,255,255,0.1)';
          btn.style.color = 'rgba(255,255,255,0.35)';
        }
      });

      this.container.appendChild(btn);
    }
  }

  private hexToRgb(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `${r},${g},${b}`;
  }
}
