import { nextRandom } from '../core/rng';
import type { TerrainKind } from '../core/types';
import type { Biome } from '../data/missions';
import { TILE_H, TILE_W } from './iso';

interface Palette {
  top: string;
  top2: string;
  side: string;
  detail: string;
}

const BASE: Record<TerrainKind, Palette> = {
  herbe: { top: '#86A94F', top2: '#9DBB5C', side: '#6B4A35', detail: '#C9D97A' },
  foret: { top: '#5E8A45', top2: '#4C7439', side: '#5A3F2E', detail: '#E0B34C' },
  pierre: { top: '#C9BFA8', top2: '#B5AA92', side: '#7D7262', detail: '#E8E0CB' },
  sable: { top: '#E6CF97', top2: '#D9BE82', side: '#A88A5A', detail: '#F5E6BF' },
  eau: { top: '#2E8C9E', top2: '#3FA8B5', side: '#1D5C6B', detail: '#BFF3F0' },
  marais: { top: '#4F7462', top2: '#5E8670', side: '#3B4B3A', detail: '#8FB59A' },
  cuivre: { top: '#5B6E68', top2: '#6F8580', side: '#3B3F3C', detail: '#5FA38A' },
  vide: { top: '#000', top2: '#000', side: '#000', detail: '#000' },
};

const BIOME_TINT: Record<Biome, Partial<Record<TerrainKind, Partial<Palette>>>> = {
  foret: { herbe: { top: '#A2A84A', top2: '#B8B656', detail: '#F0C75A' }, foret: { top: '#8C8A3A', top2: '#76752F' } },
  cote: { herbe: { top: '#8DB35A', top2: '#A3C46B' } },
  marais: { herbe: { top: '#6D8E58', top2: '#7C9C63' } },
  forge: { pierre: { top: '#8F857A', top2: '#7D7468', side: '#4D4740' } },
  citadelle: { pierre: { top: '#A89C92', top2: '#958A80', side: '#5A5049', detail: '#C9BFB5' } },
};

export function paletteFor(biome: Biome, t: TerrainKind): Palette {
  return { ...BASE[t], ...(BIOME_TINT[biome][t] ?? {}) };
}

const SCALE = 2;
const textureCache = new Map<string, HTMLCanvasElement>();

function diamondPath(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w, h / 2);
  ctx.lineTo(w / 2, h);
  ctx.lineTo(0, h / 2);
  ctx.closePath();
}

/** Texture peinte du dessus d'une case (losange transparent autour). */
export function topTexture(biome: Biome, t: TerrainKind, variant: number): HTMLCanvasElement {
  const k = `${biome}:${t}:${variant}`;
  const hit = textureCache.get(k);
  if (hit) return hit;
  const w = TILE_W * SCALE;
  const h = TILE_H * SCALE;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const pal = paletteFor(biome, t);
  diamondPath(ctx, w, h);
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, pal.top2);
  g.addColorStop(1, pal.top);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  let seed = variant * 7919 + t.length * 104729 + biome.length * 31;
  const rnd = () => {
    const r = nextRandom(seed);
    seed = r.state;
    return r.value;
  };
  const dots = t === 'eau' ? 14 : 40;
  for (let i = 0; i < dots; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    ctx.globalAlpha = 0.18 + rnd() * 0.25;
    ctx.fillStyle = rnd() > 0.5 ? pal.detail : pal.side;
    if (t === 'herbe' || t === 'foret' || t === 'marais') {
      ctx.fillRect(x, y, 2 * SCALE, (4 + rnd() * 5) * SCALE);
    } else if (t === 'pierre') {
      ctx.strokeStyle = pal.side;
      ctx.lineWidth = SCALE;
      ctx.strokeRect(x, y, (10 + rnd() * 14) * SCALE, (5 + rnd() * 6) * SCALE);
    } else if (t === 'eau') {
      ctx.fillStyle = pal.detail;
      ctx.fillRect(x, y, (8 + rnd() * 16) * SCALE, 1.5 * SCALE);
    } else if (t === 'cuivre') {
      ctx.fillStyle = pal.detail;
      ctx.beginPath();
      ctx.arc(x, y, (1.5 + rnd() * 3) * SCALE, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, (1 + rnd() * 2) * SCALE, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (t === 'cuivre') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#2A302D';
    ctx.lineWidth = SCALE;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }
  if (t === 'foret') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#E0B34C' : '#C9693A';
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 4 * SCALE, 2 * SCALE, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Liseré clair sur les arêtes arrière, sombre devant : volume peint.
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2 * SCALE;
  ctx.strokeStyle = '#FFF6DA';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w / 2, 0);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.strokeStyle = '#1B1420';
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w / 2, h);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  textureCache.set(k, c);
  return c;
}

export function clearTileCache(): void {
  textureCache.clear();
}
