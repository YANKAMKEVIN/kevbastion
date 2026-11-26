import { tileAt } from '../core/grid';
import type { GridMap, Pos } from '../core/types';

/** Dimensions du monde isométrique (unités monde, avant zoom caméra). */
export const TILE_W = 128;
export const TILE_H = 64;
export const H_STEP = 26;
export const BASE_DEPTH = 18;

export interface Pt {
  x: number;
  y: number;
}

export function tileTop(map: GridMap, p: Pos): number {
  const t = tileAt(map, p);
  if (!t) return 0;
  return t.h * H_STEP + (t.terrain === 'eau' ? -8 : 0);
}

/** Centre du losange supérieur d'une case, en coordonnées monde. */
export function toWorld(map: GridMap, p: Pos, h = tileTop(map, p)): Pt {
  return { x: (p.x - p.y) * (TILE_W / 2), y: (p.x + p.y) * (TILE_H / 2) - h };
}

export function worldBounds(map: GridMap): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const w = toWorld(map, { x, y });
      minX = Math.min(minX, w.x - TILE_W / 2);
      maxX = Math.max(maxX, w.x + TILE_W / 2);
      minY = Math.min(minY, w.y - TILE_H / 2 - 120);
      maxY = Math.max(maxY, w.y + TILE_H / 2 + BASE_DEPTH + tileTop(map, { x, y }));
    }
  return { minX, minY, maxX, maxY };
}

function inDiamond(dx: number, dy: number): boolean {
  return Math.abs(dx) / (TILE_W / 2) + Math.abs(dy) / (TILE_H / 2) <= 1;
}

/** Case sous un point monde : on teste du premier plan vers le fond (les cases hautes masquent). */
export function pickTile(map: GridMap, w: Pt): Pos | null {
  for (let d = map.width + map.height - 2; d >= 0; d--) {
    for (let x = Math.min(d, map.width - 1); x >= 0; x--) {
      const y = d - x;
      if (y < 0 || y >= map.height) continue;
      const t = tileAt(map, { x, y });
      if (!t || t.terrain === 'vide') continue;
      const c = toWorld(map, { x, y });
      if (inDiamond(w.x - c.x, w.y - c.y)) return { x, y };
    }
  }
  return null;
}
