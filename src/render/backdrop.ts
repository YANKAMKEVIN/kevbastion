/**
 * Fond du plateau (illustration du biome + vignettage) mis en cache hors écran.
 * Redessiner chaque image une grande illustration mise à l'échelle et un dégradé radial plein écran
 * coûtait l'essentiel du temps d'image sur mobile lent ; on ne le recompose plus que si la taille,
 * la densité de pixels, le biome ou le décalage de parallaxe (au pixel près) changent.
 */
export class Backdrop {
  private cache: HTMLCanvasElement | null = null;
  private key = '';
  /** Nombre de recompositions (tests et mesures). */
  rebuilds = 0;

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, img: HTMLImageElement | null, biome: string, par: { x: number; y: number }): void {
    const dpr = ctx.getTransform().a || 1;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    const key = backdropKey(biome, pw, ph, dpr, par, !!img);
    if (key !== this.key || !this.cache) {
      this.cache ??= document.createElement('canvas');
      if (this.cache.width !== pw || this.cache.height !== ph) {
        this.cache.width = pw;
        this.cache.height = ph;
      }
      const c = this.cache.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintBackdrop(c, w, h, img, par);
      this.key = key;
      this.rebuilds++;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.cache, 0, 0);
    ctx.restore();
  }
}

/** Clé de cache : le décalage de parallaxe est arrondi au pixel physique. */
export function backdropKey(biome: string, pw: number, ph: number, dpr: number, par: { x: number; y: number }, hasImage: boolean): string {
  return `${biome}|${pw}x${ph}|${dpr.toFixed(3)}|${Math.round(par.x * dpr)},${Math.round(par.y * dpr)}|${hasImage ? 1 : 0}`;
}

function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, img: HTMLImageElement | null, par: { x: number; y: number }): void {
  if (img) {
    const s = Math.max(w / img.width, h / img.height) * 1.08;
    ctx.fillStyle = '#141A2E';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, (w - img.width * s) / 2 + par.x, (h - img.height * s) / 2 + par.y, img.width * s, img.height * s);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3A2547');
    g.addColorStop(0.6, '#1E2440');
    g.addColorStop(1, '#141A2E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const v = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(20,26,46,0.15)');
  v.addColorStop(1, 'rgba(12,14,28,0.78)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}
