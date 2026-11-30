import { tileAt } from '../core/grid';
import type { BattleState, GridMap, Pos, Unit } from '../core/types';

/**
 * Curseur du plateau au clavier (et à la manette) : les flèches suivent les axes de la grille,
 * tournés d'un huitième de tour à l'écran (haut ↗, droite ↘, bas ↙, gauche ↖).
 */
export const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
};

/** Une case où le curseur peut se poser (dans la carte, pas dans le vide). */
export function cursorTile(map: GridMap, p: Pos): boolean {
  const t = tileAt(map, p);
  return !!t && t.terrain !== 'vide';
}

/** Case suivante dans une direction, en sautant les trous ; reste sur place au bord de la carte. */
export function stepCursor(map: GridMap, from: Pos, dx: number, dy: number): Pos {
  let p = { x: from.x + dx, y: from.y + dy };
  while (p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height) {
    if (cursorTile(map, p)) return p;
    p = { x: p.x + dx, y: p.y + dy };
  }
  return from;
}

/** Où apparaît le curseur : sur l'unité choisie, sinon sur le premier héros, sinon au centre. */
export function initialCursor(s: BattleState, selected: Unit | undefined): Pos {
  if (selected) return { ...selected.pos };
  const hero = s.units.find((u) => u.team === 'heros' && u.hp > 0 && !u.isObject);
  if (hero) return { ...hero.pos };
  return { x: Math.floor(s.map.width / 2), y: Math.floor(s.map.height / 2) };
}

/** Cible la plus proche du curseur parmi celles proposées (pour poser le curseur en mode visée). */
export function nearestTarget(targets: readonly Pos[], from: Pos): Pos | null {
  let best: Pos | null = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = Math.abs(t.x - from.x) + Math.abs(t.y - from.y);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best ? { ...best } : null;
}
