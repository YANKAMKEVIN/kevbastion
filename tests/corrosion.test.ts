import { describe, expect, it } from 'vitest';
import { corrosion, CORROSION_MIN, CORROSION_PHASE } from '../src/core/corrosion';
import { arena, foe, hero, P } from './fixtures';

const battle = () => arena([hero('brune', P(1, 1)), foe('rouillard', P(4, 4))]);

describe('la Rouille ronge les bords de l’écran', () => {
  it('premier tour, phase des héros : à peine aux coins', () => {
    expect(corrosion(battle())).toBe(CORROSION_MIN);
  });

  it('elle bondit pendant sa phase et se retire quand les héros reprennent la main', () => {
    const s = battle();
    const calme = corrosion(s);
    s.phase = 'rouille';
    expect(corrosion(s)).toBeCloseTo(calme + CORROSION_PHASE, 5);
    s.phase = 'heros';
    expect(corrosion(s)).toBe(calme);
  });

  it('elle gagne à chaque tour, sans jamais reculer ni dépasser 1', () => {
    const s = battle();
    let last = -1;
    for (let t = 1; t <= s.turnLimit + 3; t++) {
      s.turn = t;
      const c = corrosion(s);
      expect(c).toBeGreaterThanOrEqual(last);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
      last = c;
    }
    s.turn = s.turnLimit;
    s.phase = 'rouille';
    expect(corrosion(s)).toBe(1);
  });

  it('missions de survie et de protection : l’échéance est la durée à tenir', () => {
    const s = arena([hero('brune', P(1, 1))], undefined, { type: 'survivre', turns: 5 });
    s.turn = 5;
    expect(corrosion(s)).toBe(1 - CORROSION_PHASE);
    const p = arena([hero('brune', P(1, 1))], undefined, { type: 'proteger', turns: 3 });
    p.turn = 2;
    expect(corrosion(p)).toBeCloseTo(CORROSION_MIN + (1 - CORROSION_MIN - CORROSION_PHASE) / 2, 2);
  });

  it('victoire : le cadre redevient net ; défaite : elle a tout pris', () => {
    const s = battle();
    s.turn = 9;
    s.outcome = 'victoire';
    expect(corrosion(s)).toBe(0);
    s.outcome = 'defaite';
    expect(corrosion(s)).toBe(1);
  });

  it('échéance d’un seul tour : pas de division par zéro', () => {
    const s = battle();
    s.turnLimit = 1;
    expect(corrosion(s)).toBe(1 - CORROSION_PHASE);
  });
});
