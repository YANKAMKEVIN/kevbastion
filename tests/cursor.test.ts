import { describe, expect, it } from 'vitest';
import { ARROWS, cursorTile, initialCursor, nearestTarget, stepCursor } from '../src/battle/cursor';
import { keyCommand } from '../src/battle/keys';
import { parseMap } from '../src/core/grid';
import { P, arena, foe, hero } from './fixtures';

/** Carte avec un trou au milieu de la deuxième ligne et un bord vide à droite. */
const HOLE = parseMap({
  terrain: ['hhhh.', 'h..h.', 'hhhh.'],
  heights: ['00000', '00000', '00000'],
});

describe('curseur du plateau (clavier, manette)', () => {
  it('les quatre flèches suivent les axes de la grille', () => {
    expect(ARROWS.ArrowUp).toEqual([0, -1]);
    expect(ARROWS.ArrowDown).toEqual([0, 1]);
    expect(ARROWS.ArrowLeft).toEqual([-1, 0]);
    expect(ARROWS.ArrowRight).toEqual([1, 0]);
    expect(keyCommand('ArrowLeft')).toEqual({ type: 'cursor', dx: -1, dy: 0 });
    expect(keyCommand('f')).toEqual({ type: 'end' });
    expect(keyCommand('F')).toEqual({ type: 'end' });
  });
  it('avance d’une case et s’arrête au bord de la carte', () => {
    expect(stepCursor(HOLE, P(0, 0), 1, 0)).toEqual(P(1, 0));
    expect(stepCursor(HOLE, P(0, 0), -1, 0)).toEqual(P(0, 0));
    expect(stepCursor(HOLE, P(0, 0), 0, -1)).toEqual(P(0, 0));
    expect(stepCursor(HOLE, P(0, 2), 0, 1)).toEqual(P(0, 2));
  });
  it('saute les trous, et reste sur place s’il n’y a que du vide derrière', () => {
    expect(stepCursor(HOLE, P(0, 1), 1, 0)).toEqual(P(3, 1));
    expect(stepCursor(HOLE, P(1, 0), 0, 1)).toEqual(P(1, 2));
    expect(stepCursor(HOLE, P(3, 0), 1, 0)).toEqual(P(3, 0));
    expect(cursorTile(HOLE, P(1, 1))).toBe(false);
    expect(cursorTile(HOLE, P(9, 9))).toBe(false);
    expect(cursorTile(HOLE, P(0, 0))).toBe(true);
  });
  it('apparaît sur l’unité choisie, sinon sur le premier héros vivant, sinon au centre', () => {
    const b = arena([hero('brune', P(2, 3)), hero('isko', P(4, 1)), foe('rouillard', P(5, 5))]);
    expect(initialCursor(b, b.units[1])).toEqual(P(4, 1));
    expect(initialCursor(b, undefined)).toEqual(P(2, 3));
    (b.units[0] as { hp: number }).hp = 0;
    expect(initialCursor(b, undefined)).toEqual(P(4, 1));
    const empty = arena([foe('rouillard', P(5, 5))]);
    expect(initialCursor(empty, undefined)).toEqual(P(3, 3));
  });
  it('vise la cible la plus proche (copie, pas la même référence)', () => {
    const t = [P(5, 5), P(1, 2), P(0, 4)];
    const n = nearestTarget(t, P(0, 1));
    expect(n).toEqual(P(1, 2));
    expect(n).not.toBe(t[1]);
    expect(nearestTarget([], P(0, 0))).toBeNull();
  });
});
