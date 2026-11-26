import { describe, expect, it } from 'vitest';
import { distanceField, fromKey, hasLineOfSight, isStandable, key, manhattan, parseMap, pathTo, reachable, tileAt } from '../src/core/grid';
import { P, foe, hero } from './fixtures';

const MAP = parseMap({
  terrain: ['hhhhh', 'hfhhh', 'hhehh', 'hhhhh', 'hhhhh'],
  heights: ['00000', '00000', '00000', '00120', '00000'],
  props: ['.....', '.....', '.....', '.C...', '.....'],
});

describe('parseMap', () => {
  it('lit terrains, hauteurs et décors', () => {
    expect(MAP.width).toBe(5);
    expect(tileAt(MAP, P(1, 1))?.terrain).toBe('foret');
    expect(tileAt(MAP, P(3, 3))?.h).toBe(2);
    expect(tileAt(MAP, P(1, 3))?.prop).toBe('pilier');
  });
  it('refuse un terrain inconnu', () => {
    expect(() => parseMap({ terrain: ['hz'], heights: ['00'] })).toThrow(/Terrain inconnu/);
  });
  it('refuse une hauteur invalide', () => {
    expect(() => parseMap({ terrain: ['hh'], heights: ['09'] })).toThrow(/Hauteur/);
  });
  it('refuse des lignes de hauteurs incohérentes', () => {
    expect(() => parseMap({ terrain: ['hh', 'hh'], heights: ['00'] })).toThrow();
  });
  it('refuse un décor inconnu', () => {
    expect(() => parseMap({ terrain: ['hh'], heights: ['00'], props: ['.Q'] })).toThrow(/Décor/);
  });
});

describe('utilitaires', () => {
  it('clé et position sont réciproques', () => {
    expect(fromKey(key(P(7, 12)))).toEqual(P(7, 12));
  });
  it('distance de Manhattan', () => {
    expect(manhattan(P(0, 0), P(3, 4))).toBe(7);
  });
  it('hors carte = null', () => {
    expect(tileAt(MAP, P(-1, 0))).toBeNull();
    expect(tileAt(MAP, P(5, 0))).toBeNull();
  });
  it('eau et décors ne sont pas praticables à pied', () => {
    expect(isStandable(MAP, P(2, 2), false)).toBe(false);
    expect(isStandable(MAP, P(2, 2), true)).toBe(true);
    expect(isStandable(MAP, P(1, 3), true)).toBe(false);
  });
});

describe('reachable', () => {
  it('la forêt coûte 2', () => {
    const u = hero('brune', P(0, 1));
    const r = reachable(MAP, [u], u, 3);
    expect(r.cost.get(key(P(1, 1)))).toBe(2);
  });
  it('monter d’un niveau coûte 1 de plus, deux niveaux d’un coup est impossible', () => {
    const u = hero('brune', P(2, 4));
    const r = reachable(MAP, [u], u, 6);
    expect(r.cost.get(key(P(2, 3)))).toBe(2);
    const fromLow = hero('brune', P(3, 4));
    const r2 = reachable(MAP, [fromLow], fromLow, 1);
    expect(r2.cost.has(key(P(3, 3)))).toBe(false);
  });
  it('les ennemis bloquent, les alliés se traversent sans s’y arrêter', () => {
    const u = hero('brune', P(0, 0));
    const ally = hero('isko', P(1, 0));
    const enemy = foe('rouillard', P(0, 1));
    const r = reachable(MAP, [u, ally, enemy], u, 2);
    expect(r.cost.has(key(P(1, 0)))).toBe(false);
    expect(r.cost.has(key(P(2, 0)))).toBe(true);
    expect(r.cost.has(key(P(0, 1)))).toBe(false);
  });
  it('les volants survolent l’eau', () => {
    const e = foe('essaim', P(2, 1));
    const r = reachable(MAP, [e], e, 1);
    expect(r.cost.has(key(P(2, 2)))).toBe(true);
  });
  it('pathTo reconstruit un chemin contigu', () => {
    const u = hero('sacha', P(0, 0));
    const r = reachable(MAP, [u], u, 5);
    const path = pathTo(r, u.pos, P(3, 1));
    expect(path[0]).toEqual(P(0, 0));
    expect(path[path.length - 1]).toEqual(P(3, 1));
    for (let i = 1; i < path.length; i++) expect(manhattan(path[i - 1]!, path[i]!)).toBe(1);
  });
});

describe('ligne de vue', () => {
  it('un pilier bloque', () => {
    expect(hasLineOfSight(MAP, P(0, 3), P(2, 3))).toBe(false);
  });
  it('terrain dégagé : vue libre', () => {
    expect(hasLineOfSight(MAP, P(0, 0), P(4, 0))).toBe(true);
  });
});

describe('distanceField', () => {
  it('donne 0 sur la cible et croît avec la distance', () => {
    const f = distanceField(MAP, [P(0, 0)], false);
    expect(f.get(key(P(0, 0)))).toBe(0);
    expect(f.get(key(P(4, 0)))).toBe(4);
    expect(f.has(key(P(2, 2)))).toBe(false);
  });
});
