import type { StatusKind, Unit } from '../core/types';
import { getImage, unitImagePath } from './assets';
import { TILE_H, TILE_W } from './iso';
import { FOE_DASH, NO_DASH, RULE } from './palette';

export interface UnitVisual {
  id: string;
  x: number;
  y: number;
  alpha: number;
  /** Éclair blanc quand l'unité est touchée (0..1). */
  flash: number;
  /** Décalage vertical (saut, élan). */
  lift: number;
  facing: 1 | -1;
  scale: number;
  appear: number;
}

const SIZE: Partial<Record<Unit['kind'], number>> = {
  colosse: 270, sentinelle: 185, essaim: 120, chaudron: 150, phare: 235, noyau: 125,
};

const STATUS_STYLE: Record<StatusKind, { color: string; glyph: string }> = {
  provoque: { color: '#FF6B4A', glyph: '!' },
  etourdi: { color: '#FFD23F', glyph: '✦' },
  brulure: { color: '#B04BFF', glyph: '♨' },
  garde: { color: '#6FB7FF', glyph: '◆' },
  inspire: { color: '#F2B544', glyph: '▲' },
  hate: { color: '#7CF29A', glyph: '»' },
};

const flashCache = new Map<HTMLImageElement, HTMLCanvasElement>();

/** Silhouette blanche pré-calculée pour l'éclair d'impact (évite ctx.filter, lent sur Safari). */
function whiteSilhouette(img: HTMLImageElement): HTMLCanvasElement {
  const hit = flashCache.get(img);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, c.width, c.height);
  flashCache.set(img, c);
  return c;
}

function imageFor(u: Unit): HTMLImageElement | null {
  if (u.kind === 'phare') return getImage('deco/phare.webp');
  if (u.kind === 'noyau') return getImage('deco/cristal.webp');
  return getImage(unitImagePath(u.kind));
}

export function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  v: UnitVisual,
  time: number,
  selected: boolean,
  activePhase: boolean,
): void {
  const size = (SIZE[u.kind] ?? 160) * v.scale * v.appear;
  const img = imageFor(u);
  const done = activePhase && u.acted && !u.isObject;
  const breathe = u.isObject ? 1 : 1 + Math.sin(time / 420 + v.x * 0.01) * 0.018;
  const hover = u.flying ? Math.sin(time / 260 + v.x) * 6 - 26 : 0;
  ctx.save();
  ctx.globalAlpha = v.alpha;
  // Anneau d'équipe au sol.
  const ring = u.team === 'heros' ? RULE.ringHero : RULE.ringFoe;
  ctx.fillStyle = 'rgba(8,10,20,0.42)';
  ctx.beginPath();
  ctx.ellipse(v.x, v.y, TILE_W * 0.3, TILE_H * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!u.isObject) {
    ctx.strokeStyle = ring;
    ctx.globalAlpha = v.alpha * (done ? 0.35 : 0.9);
    ctx.lineWidth = selected ? 5 : 3;
    // La couleur ne suffit pas : l'anneau de la Rouille est en tirets.
    ctx.setLineDash((u.team === 'heros' ? NO_DASH : FOE_DASH) as number[]);
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, TILE_W * (selected ? 0.36 + Math.sin(time / 160) * 0.02 : 0.32), TILE_H * (selected ? 0.36 : 0.32), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(NO_DASH as number[]);
    ctx.globalAlpha = v.alpha;
  }
  const footY = v.y + 10 - v.lift + hover;
  if (img) {
    const h = size * breathe;
    const w = (size * img.width) / img.height;
    ctx.save();
    ctx.translate(v.x, footY);
    ctx.scale(v.facing * (u.team === 'heros' || u.isObject ? 1 : -1), 1);
    if (done) ctx.globalAlpha = v.alpha * 0.72;
    ctx.drawImage(img, -w / 2, -h, w, h);
    if (v.flash > 0) {
      ctx.globalAlpha = v.flash * v.alpha;
      ctx.drawImage(whiteSilhouette(img), -w / 2, -h, w, h);
    }
    ctx.restore();
  } else {
    drawToken(ctx, u, v, footY, size);
  }
  if (u.hp > 0 && v.appear > 0.9) drawBars(ctx, u, v.x, footY - size * 0.98);
  ctx.restore();
}

function drawToken(ctx: CanvasRenderingContext2D, u: Unit, v: UnitVisual, footY: number, size: number): void {
  const color = u.team === 'heros' ? '#B8402F' : '#5FA38A';
  ctx.fillStyle = color;
  ctx.strokeStyle = '#141A2E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(v.x - size * 0.22, footY - size * 0.8, size * 0.44, size * 0.8, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = v.flash > 0 ? '#FFF' : '#F4E8CF';
  ctx.font = `900 ${Math.round(size * 0.25)}px 'Grenze Gotisch', serif`;
  ctx.textAlign = 'center';
  ctx.fillText(u.kind.slice(0, 1).toUpperCase(), v.x, footY - size * 0.38);
}

function drawBars(ctx: CanvasRenderingContext2D, u: Unit, x: number, y: number): void {
  const w = u.boss ? 120 : 70;
  const h = u.boss ? 12 : 9;
  const ratio = u.hp / u.maxHp;
  ctx.fillStyle = 'rgba(12,14,28,0.85)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = u.team === 'heros' ? (ratio > 0.35 ? RULE.hpHero : RULE.hpLow) : RULE.hpFoe;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, Math.max(2, w * ratio), h, 4);
  ctx.fill();
  let sx = x + w / 2 + 14;
  for (const s of u.statuses) {
    const st = STATUS_STYLE[s.kind];
    ctx.fillStyle = st.color;
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141A2E';
    ctx.font = '900 14px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.glyph, sx, y + h / 2 + 1);
    sx += 24;
  }
}
