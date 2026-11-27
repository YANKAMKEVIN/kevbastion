import { tileAt } from '../core/grid';
import type { BattleState, Pos, PropKind, Unit } from '../core/types';
import type { Biome } from '../data/missions';
import { getImage, unitImagePath } from './assets';
import { Camera } from './camera';
import { Fx } from './fx';
import { BASE_DEPTH, H_STEP, TILE_H, TILE_W, tileTop, toWorld, worldBounds, type Pt } from './iso';
import { paletteFor, topTexture } from './tiles';
import { drawUnit, type UnitVisual } from './units';

export interface Highlights {
  move: Set<number>;
  range: Set<number>;
  area: Set<number>;
  path: Pos[];
  zone: Pos[];
  hover: Pos | null;
  selected: string | null;
  targetable: Set<number>;
}

export const emptyHighlights = (): Highlights => ({
  move: new Set(), range: new Set(), area: new Set(), path: [], zone: [], hover: null, selected: null, targetable: new Set(),
});

const PROP_SIZE: Record<PropKind, number> = {
  arbre: 160, pin: 165, rocher: 92, pilier: 160, caisse: 100, cristal: 115, brasero: 115, tuyau: 125, phare: 235,
};

const k = (x: number, y: number) => y * 1000 + x;

/** Rendu du plateau isométrique : fond, cases, décors, unités, effets. */
export class BoardRenderer {
  camera = new Camera();
  fx = new Fx();
  hl: Highlights = emptyHighlights();
  visuals = new Map<string, UnitVisual>();
  state: BattleState | null = null;
  biome: Biome = 'foret';
  showGrid = true;
  private time = 0;

  setBattle(state: BattleState, biome: Biome): void {
    this.state = state;
    this.biome = biome;
    this.visuals.clear();
    for (const u of state.units) this.syncVisual(u);
  }

  bounds(): ReturnType<typeof worldBounds> {
    return worldBounds((this.state as BattleState).map);
  }

  /** Crée ou recale la représentation visuelle d'une unité sur son état logique. */
  syncVisual(u: Unit, snap = true): UnitVisual {
    const map = (this.state as BattleState).map;
    let v = this.visuals.get(u.id);
    const w = toWorld(map, u.pos);
    if (!v) {
      v = { id: u.id, x: w.x, y: w.y, alpha: u.hp > 0 ? 1 : 0, flash: 0, lift: 0, facing: u.team === 'heros' ? 1 : -1, scale: 1, appear: 1 };
      this.visuals.set(u.id, v);
    } else if (snap) {
      v.x = w.x;
      v.y = w.y;
    }
    return v;
  }

  worldOf(p: Pos): Pt {
    return toWorld((this.state as BattleState).map, p);
  }

  draw(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, dt: number): void {
    this.time += dt;
    this.fx.update(dt);
    ctx.save();
    this.drawBackground(ctx, cssW, cssH);
    const state = this.state;
    if (!state) {
      ctx.restore();
      return;
    }
    const cam = this.camera;
    const sh = this.fx.shakeOffset();
    ctx.translate(cam.view.left + cam.view.width / 2 + sh.x, cam.view.top + cam.view.height / 2 + sh.y);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    const { map } = state;
    // Ombre portée du plateau entier, pour le détacher du décor.
    const b = worldBounds(map);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#0B0E1A';
    ctx.beginPath();
    ctx.ellipse((b.minX + b.maxX) / 2, b.maxY + 10, (b.maxX - b.minX) * 0.52, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const byDepth: Unit[][] = [];
    for (const u of state.units) {
      const v = this.visuals.get(u.id);
      if (!v || v.alpha <= 0.01) continue;
      // Profondeur d'après la position visuelle (pendant les déplacements).
      const d = Math.round(v.y / (TILE_H / 2) + (tileTop(map, u.pos) / (TILE_H / 2)));
      (byDepth[Math.max(0, d)] ??= []).push(u);
    }
    const maxD = map.width + map.height;
    for (let d = 0; d <= maxD; d++) {
      for (let x = 0; x < map.width; x++) {
        const y = d - x;
        if (y < 0 || y >= map.height) continue;
        this.drawTile(ctx, { x, y });
      }
      for (let x = 0; x < map.width; x++) {
        const y = d - x;
        if (y < 0 || y >= map.height) continue;
        const t = tileAt(map, { x, y });
        if (t?.prop) this.drawProp(ctx, t.prop, toWorld(map, { x, y }), this.hidesUnit(x, y));
      }
      for (const u of (byDepth[d] ?? []).sort((a, c) => (this.visuals.get(a.id)?.y ?? 0) - (this.visuals.get(c.id)?.y ?? 0))) {
        drawUnit(ctx, u, this.visuals.get(u.id) as UnitVisual, this.time, u.id === this.hl.selected, state.phase === u.team);
      }
    }
    this.drawPath(ctx);
    this.fx.drawWorld(ctx);
    ctx.restore();
  }

  private drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const img = getImage(`fonds/${this.biome}.webp`);
    if (img) {
      const s = Math.max(w / img.width, h / img.height) * 1.08;
      const par = this.state ? { x: -this.camera.x * 0.03, y: -this.camera.y * 0.03 } : { x: 0, y: 0 };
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

  private drawTile(ctx: CanvasRenderingContext2D, p: Pos): void {
    const map = (this.state as BattleState).map;
    const t = tileAt(map, p);
    if (!t || t.terrain === 'vide') return;
    const c = toWorld(map, p);
    const pal = paletteFor(this.biome, t.terrain);
    const depth = t.h * H_STEP + BASE_DEPTH + (t.terrain === 'eau' ? -8 : 0);
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    // Flanc gauche puis droit.
    ctx.fillStyle = shade(pal.side, 0.92);
    ctx.beginPath();
    ctx.moveTo(c.x - hw, c.y);
    ctx.lineTo(c.x, c.y + hh);
    ctx.lineTo(c.x, c.y + hh + depth);
    ctx.lineTo(c.x - hw, c.y + depth);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(pal.side, 0.7);
    ctx.beginPath();
    ctx.moveTo(c.x + hw, c.y);
    ctx.lineTo(c.x, c.y + hh);
    ctx.lineTo(c.x, c.y + hh + depth);
    ctx.lineTo(c.x + hw, c.y + depth);
    ctx.closePath();
    ctx.fill();
    if (t.h > 0) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= t.h; i++) {
        ctx.beginPath();
        ctx.moveTo(c.x - hw, c.y + i * H_STEP);
        ctx.lineTo(c.x, c.y + hh + i * H_STEP);
        ctx.lineTo(c.x + hw, c.y + i * H_STEP);
        ctx.stroke();
      }
    }
    const variant = (p.x * 7 + p.y * 13) % 3;
    ctx.drawImage(topTexture(this.biome, t.terrain, variant), c.x - hw, c.y - hh, TILE_W, TILE_H);
    if (t.terrain === 'eau') {
      ctx.save();
      diamond(ctx, c, 1);
      ctx.clip();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#E9FFFB';
      ctx.lineWidth = 2;
      const off = (this.time / 30 + p.x * 17 + p.y * 9) % 40;
      for (let i = -2; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(c.x - hw + off + i * 40, c.y - 6 + i * 6);
        ctx.lineTo(c.x - hw + off + i * 40 + 22, c.y - 6 + i * 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.drawOverlay(ctx, p, c);
  }

  private drawOverlay(ctx: CanvasRenderingContext2D, p: Pos, c: Pt): void {
    const key = k(p.x, p.y);
    const pulse = 0.5 + 0.5 * Math.sin(this.time / 220);
    const fill = (color: string, stroke: string, inset = 0.92, width = 2.5) => {
      ctx.fillStyle = color;
      diamond(ctx, c, inset);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    if (this.showGrid) {
      ctx.strokeStyle = 'rgba(20,26,46,0.22)';
      ctx.lineWidth = 1;
      diamond(ctx, c, 1);
      ctx.stroke();
    }
    if (this.hl.zone.some((z) => z.x === p.x && z.y === p.y))
      fill(`rgba(242,181,68,${0.25 + pulse * 0.25})`, '#FFD27A', 0.9, 3);
    if (this.hl.move.has(key)) fill('rgba(46,170,160,0.34)', 'rgba(140,240,226,0.85)');
    if (this.hl.range.has(key)) fill('rgba(184,64,47,0.22)', 'rgba(255,138,107,0.55)', 0.92, 1.5);
    if (this.hl.targetable.has(key)) fill(`rgba(255,110,80,${0.3 + pulse * 0.2})`, '#FF8A6B', 0.8, 3);
    if (this.hl.area.has(key)) fill(`rgba(255,210,122,${0.35 + pulse * 0.2})`, '#FFE3A3', 0.92, 3);
    if (this.hl.hover && this.hl.hover.x === p.x && this.hl.hover.y === p.y) {
      ctx.strokeStyle = '#FFF6DA';
      ctx.lineWidth = 3;
      diamond(ctx, c, 0.98);
      ctx.stroke();
    }
  }

  /** Un décor haut devient translucide s'il masque une unité placée derrière lui. */
  private hidesUnit(x: number, y: number): boolean {
    const s = this.state as BattleState;
    return s.units.some((u) => u.hp > 0 && u.pos.x + u.pos.y < x + y && Math.abs(u.pos.x - u.pos.y - (x - y)) <= 1 && x + y - (u.pos.x + u.pos.y) <= 2);
  }

  private drawProp(ctx: CanvasRenderingContext2D, prop: PropKind, c: Pt, fade = false): void {
    const img = getImage(`deco/${prop}.webp`);
    const size = PROP_SIZE[prop];
    ctx.fillStyle = 'rgba(10,12,24,0.3)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 4, TILE_W * 0.32, TILE_H * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const w = (size * img.width) / img.height;
      if (fade && size > 120) ctx.globalAlpha = 0.5;
      ctx.drawImage(img, c.x - w / 2, c.y + 12 - size, w, size);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = prop === 'cristal' ? '#B04BFF' : prop === 'arbre' || prop === 'pin' ? '#5E8A45' : '#9A8F86';
    ctx.beginPath();
    ctx.moveTo(c.x - 26, c.y + 6);
    ctx.lineTo(c.x, c.y - size * 0.7);
    ctx.lineTo(c.x + 26, c.y + 6);
    ctx.closePath();
    ctx.fill();
  }

  private drawPath(ctx: CanvasRenderingContext2D): void {
    const path = this.hl.path;
    if (path.length < 2) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,246,218,0.9)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([2, 14]);
    ctx.lineDashOffset = -this.time / 40;
    ctx.beginPath();
    path.forEach((p, i) => {
      const w = this.worldOf(p);
      if (i === 0) ctx.moveTo(w.x, w.y);
      else ctx.lineTo(w.x, w.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = this.worldOf(path[path.length - 1] as Pos);
    ctx.fillStyle = '#FFF6DA';
    ctx.beginPath();
    ctx.ellipse(end.x, end.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function diamond(ctx: CanvasRenderingContext2D, c: Pt, s: number): void {
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - (TILE_H / 2) * s);
  ctx.lineTo(c.x + (TILE_W / 2) * s, c.y);
  ctx.lineTo(c.x, c.y + (TILE_H / 2) * s);
  ctx.lineTo(c.x - (TILE_W / 2) * s, c.y);
  ctx.closePath();
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

export { unitImagePath };
