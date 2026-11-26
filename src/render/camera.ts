import type { Pt } from './iso';

/** Caméra 2D : position monde au centre de l'écran + zoom. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  minZoom = 0.35;
  maxZoom = 2.5;
  /** Zone utile de l'écran (en px CSS), hors interface. */
  view = { left: 0, top: 0, width: 800, height: 600 };

  toScreen(w: Pt): Pt {
    return {
      x: (w.x - this.x) * this.zoom + this.view.left + this.view.width / 2,
      y: (w.y - this.y) * this.zoom + this.view.top + this.view.height / 2,
    };
  }

  toWorld(s: Pt): Pt {
    return {
      x: (s.x - this.view.left - this.view.width / 2) / this.zoom + this.x,
      y: (s.y - this.view.top - this.view.height / 2) / this.zoom + this.y,
    };
  }

  fit(b: { minX: number; minY: number; maxX: number; maxY: number }): void {
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, Math.min(this.view.width / w, this.view.height / h) * 0.96));
    this.x = (b.minX + b.maxX) / 2;
    this.y = (b.minY + b.maxY) / 2;
    this.minZoom = Math.min(this.zoom * 0.8, 0.6);
  }

  zoomAt(s: Pt, factor: number): void {
    const before = this.toWorld(s);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor));
    const after = this.toWorld(s);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
  }

  pan(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
  }

  /** Empêche de perdre le plateau hors de l'écran. */
  clamp(b: { minX: number; minY: number; maxX: number; maxY: number }): void {
    this.x = Math.max(b.minX, Math.min(b.maxX, this.x));
    this.y = Math.max(b.minY, Math.min(b.maxY, this.y));
  }
}
