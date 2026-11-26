import { describe, expect, it } from 'vitest';
import { parseMap } from '../src/core/grid';
import { SKILLS, areaOf, getSkill, isReady, targetTiles } from '../src/core/skills';
import { FLAT, P, hero } from './fixtures';

const MAP = parseMap(FLAT);

describe('catalogue', () => {
  it('chaque compétence est cohérente', () => {
    for (const s of Object.values(SKILLS)) {
      expect(s.range[0]).toBeLessThanOrEqual(s.range[1]);
      expect(s.cooldown).toBeGreaterThanOrEqual(0);
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.desc.length).toBeGreaterThan(5);
    }
  });
  it('getSkill lève une erreur pour un identifiant inconnu', () => {
    expect(() => getSkill('inexistant')).toThrow();
  });
});

describe('portées', () => {
  it('tir : de 2 à 4 cases', () => {
    const t = targetTiles(MAP, getSkill('tir'), P(0, 0));
    expect(t.some((p) => p.x === 1 && p.y === 0)).toBe(false);
    expect(t.some((p) => p.x === 4 && p.y === 0)).toBe(true);
    expect(t.some((p) => p.x === 5 && p.y === 0)).toBe(false);
  });
  it('les compétences en ligne ne ciblent que la croix', () => {
    const t = targetTiles(MAP, getSkill('percant'), P(2, 2));
    expect(t.every((p) => p.x === 2 || p.y === 2)).toBe(true);
  });
  it('les compétences sur soi ciblent la case du lanceur', () => {
    expect(targetTiles(MAP, getSkill('provocation'), P(3, 3))).toEqual([P(3, 3)]);
  });
});

describe('zones', () => {
  it('croix de rayon 1 = 5 cases', () => {
    expect(areaOf(MAP, getSkill('geyser'), P(0, 0), P(3, 3))).toHaveLength(5);
  });
  it('carré 3×3 = 9 cases, tronqué au bord', () => {
    expect(areaOf(MAP, getSkill('volee'), P(0, 5), P(3, 3))).toHaveLength(9);
    expect(areaOf(MAP, getSkill('volee'), P(0, 5), P(0, 0))).toHaveLength(4);
  });
  it('anneau autour du lanceur, sans le lanceur', () => {
    const a = areaOf(MAP, getSkill('danse'), P(2, 2), P(2, 2));
    expect(a).toHaveLength(4);
    expect(a.some((p) => p.x === 2 && p.y === 2)).toBe(false);
  });
  it('la ligne s’arrête au bord de la carte', () => {
    expect(areaOf(MAP, getSkill('percant'), P(4, 0), P(5, 0))).toHaveLength(1);
  });
  it('la ligne s’arrête sur un pilier', () => {
    const m = parseMap({ terrain: ['hhhhh'], heights: ['00000'], props: ['..C..'] });
    expect(areaOf(m, getSkill('percant'), P(0, 0), P(1, 0))).toHaveLength(1);
  });
});

describe('recharge', () => {
  it('isReady dépend du compteur', () => {
    const u = hero('brune', P(0, 0));
    expect(isReady(u, 'bouclier')).toBe(true);
    u.cooldowns.bouclier = 1;
    expect(isReady(u, 'bouclier')).toBe(false);
  });
});
