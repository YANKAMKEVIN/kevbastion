import type { GridMap, Pos, PropKind, TerrainKind, Tile, Unit } from './types';

export const DIRS: readonly Pos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

const TERRAIN_CHARS: Record<string, TerrainKind> = {
  h: 'herbe',
  p: 'pierre',
  s: 'sable',
  f: 'foret',
  e: 'eau',
  m: 'marais',
  c: 'cuivre',
  ' ': 'vide',
  '.': 'vide',
};

const PROP_CHARS: Record<string, PropKind> = {
  T: 'arbre',
  P: 'pin',
  R: 'rocher',
  C: 'pilier',
  X: 'caisse',
  K: 'cristal',
  B: 'brasero',
  U: 'tuyau',
  L: 'phare',
};

/** Coût de déplacement par terrain (Infinity = infranchissable à pied). */
export const TERRAIN_COST: Record<TerrainKind, number> = {
  herbe: 1,
  pierre: 1,
  sable: 1,
  cuivre: 1,
  foret: 2,
  marais: 2,
  eau: Infinity,
  vide: Infinity,
};

/** Bonus de défense (multiplicateur de dégâts reçus) par terrain. */
export const TERRAIN_COVER: Record<TerrainKind, number> = {
  herbe: 1,
  pierre: 1,
  sable: 1,
  cuivre: 1,
  foret: 0.85,
  marais: 1.1,
  eau: 1,
  vide: 1,
};

export interface MapSource {
  terrain: string[];
  heights: string[];
  props?: string[];
}

export function parseMap(src: MapSource): GridMap {
  const height = src.terrain.length;
  const width = Math.max(...src.terrain.map((r) => r.length));
  if (src.heights.length !== height) throw new Error('Hauteurs : nombre de lignes incohérent');
  const tiles: Tile[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tc = src.terrain[y]?.[x] ?? ' ';
      const terrain = TERRAIN_CHARS[tc];
      if (!terrain) throw new Error(`Terrain inconnu « ${tc} » en ${x},${y}`);
      const h = Number(src.heights[y]?.[x] ?? '0');
      if (!Number.isInteger(h) || h < 0 || h > 3) throw new Error(`Hauteur invalide en ${x},${y}`);
      const pc = src.props?.[y]?.[x] ?? '.';
      const prop = PROP_CHARS[pc] ?? null;
      if (pc !== '.' && pc !== ' ' && !prop) throw new Error(`Décor inconnu « ${pc} » en ${x},${y}`);
      tiles.push({ terrain, h, prop });
    }
  }
  return { width, height, tiles };
}

export function inBounds(map: GridMap, p: Pos): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height;
}

export function tileAt(map: GridMap, p: Pos): Tile | null {
  if (!inBounds(map, p)) return null;
  return map.tiles[p.y * map.width + p.x] ?? null;
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function manhattan(a: Pos, b: Pos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function key(p: Pos): number {
  return p.y * 1000 + p.x;
}

export function fromKey(k: number): Pos {
  return { x: k % 1000, y: Math.floor(k / 1000) };
}

/** Une case peut-elle accueillir une unité (indépendamment des autres unités) ? */
export function isStandable(map: GridMap, p: Pos, flying: boolean): boolean {
  const t = tileAt(map, p);
  if (!t || t.prop || t.terrain === 'vide') return false;
  if (t.terrain === 'eau' && !flying) return false;
  return true;
}

export function unitAt(units: readonly Unit[], p: Pos): Unit | undefined {
  return units.find((u) => u.hp > 0 && samePos(u.pos, p));
}

export interface Reach {
  /** Coût pour atteindre chaque case (clé = key(pos)). */
  cost: Map<number, number>;
  prev: Map<number, number>;
}

/** Dijkstra des cases atteignables par une unité ce tour-ci. */
export function reachable(map: GridMap, units: readonly Unit[], unit: Unit, budget: number): Reach {
  const cost = new Map<number, number>();
  const prev = new Map<number, number>();
  const start = key(unit.pos);
  cost.set(start, 0);
  const open: Array<[number, number]> = [[0, start]];
  while (open.length > 0) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, k] = open.shift() as [number, number];
    if (c > (cost.get(k) ?? Infinity)) continue;
    const p = fromKey(k);
    const here = tileAt(map, p);
    if (!here) continue;
    for (const d of DIRS) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const t = tileAt(map, n);
      if (!t || t.prop || t.terrain === 'vide') continue;
      let step: number;
      if (unit.flying) {
        step = 1;
      } else {
        if (t.terrain === 'eau') continue;
        const dh = t.h - here.h;
        if (Math.abs(dh) > 1) continue;
        step = TERRAIN_COST[t.terrain] + (dh > 0 ? 1 : 0);
      }
      const occupant = unitAt(units, n);
      if (occupant && occupant.team !== unit.team) continue;
      const nc = c + step;
      if (nc > budget) continue;
      const nk = key(n);
      if (nc < (cost.get(nk) ?? Infinity)) {
        cost.set(nk, nc);
        prev.set(nk, k);
        open.push([nc, nk]);
      }
    }
  }
  // Les cases occupées par des alliés sont traversables mais pas des destinations.
  for (const k of [...cost.keys()]) {
    if (k === start) continue;
    const p = fromKey(k);
    if (unitAt(units, p) || !isStandable(map, p, unit.flying)) cost.delete(k);
  }
  return { cost, prev };
}

export function pathTo(reach: Reach, from: Pos, to: Pos): Pos[] {
  const path: Pos[] = [];
  let k: number | undefined = key(to);
  const start = key(from);
  let guard = 0;
  while (k !== undefined && k !== start && guard++ < 500) {
    path.unshift(fromKey(k));
    k = reach.prev.get(k);
  }
  path.unshift(from);
  return path;
}

/** Ligne de vue : bloquée par les décors et les reliefs nettement plus hauts. */
export function hasLineOfSight(map: GridMap, a: Pos, b: Pos): boolean {
  const ta = tileAt(map, a);
  const tb = tileAt(map, b);
  if (!ta || !tb) return false;
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  const eye = Math.max(ta.h, tb.h) + 1;
  const seen = new Set<number>();
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const p = { x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) };
    if (samePos(p, a) || samePos(p, b)) continue;
    const k = key(p);
    if (seen.has(k)) continue;
    seen.add(k);
    const tile = tileAt(map, p);
    if (!tile) continue;
    if (tile.prop && tile.prop !== 'caisse' && tile.prop !== 'rocher') return false;
    if (tile.h >= eye + 1) return false;
  }
  return true;
}

/** Distance de marche (champ de distances) depuis un ensemble de cibles, unités ignorées. */
export function distanceField(map: GridMap, targets: readonly Pos[], flying: boolean): Map<number, number> {
  const dist = new Map<number, number>();
  const open: Array<[number, number]> = [];
  for (const t of targets) {
    dist.set(key(t), 0);
    open.push([0, key(t)]);
  }
  while (open.length > 0) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, k] = open.shift() as [number, number];
    if (c > (dist.get(k) ?? Infinity)) continue;
    const p = fromKey(k);
    const here = tileAt(map, p);
    if (!here) continue;
    for (const d of DIRS) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const t = tileAt(map, n);
      if (!t || t.terrain === 'vide' || t.prop) continue;
      let step = 1;
      if (!flying) {
        if (t.terrain === 'eau' || Math.abs(t.h - here.h) > 1) continue;
        step = TERRAIN_COST[t.terrain] + (here.h > t.h ? 1 : 0);
      }
      const nc = c + step;
      const nk = key(n);
      if (nc < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nc);
        open.push([nc, nk]);
      }
    }
  }
  return dist;
}
