import { describe, expect, it } from 'vitest';
import { autoBattle, nextAiActions, planUnit, playPhase } from '../src/core/ai';
import { applyAction, cloneBattle, getUnit } from '../src/core/battle';
import { MISSIONS } from '../src/data/missions';
import { P, arena, foe, hero, missionBattle } from './fixtures';

describe('IA', () => {
  it('achève une cible à portée plutôt que de taper un tank', () => {
    const b = arena([hero('brune', P(2, 1)), hero('isko', P(1, 2)), foe('rouillard', P(2, 2))]);
    b.phase = 'rouille';
    getUnit(b, 'isko')!.hp = 3;
    const plan = planUnit(b, getUnit(b, 'rouillard-2-2')!);
    expect(plan.skillId).toBe('poing');
    expect(plan.target).toEqual(P(1, 2));
  });
  it('respecte la provocation', () => {
    const b = arena([hero('brune', P(2, 1)), hero('isko', P(1, 2)), foe('rouillard', P(2, 2))]);
    b.phase = 'rouille';
    getUnit(b, 'isko')!.hp = 3;
    getUnit(b, 'rouillard-2-2')!.statuses.push({ kind: 'provoque', turns: 1, sourceId: 'brune' });
    const plan = planUnit(b, getUnit(b, 'rouillard-2-2')!);
    expect(plan.target).toEqual(P(2, 1));
  });
  it('s’approche quand rien n’est à portée', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    b.phase = 'rouille';
    const plan = planUnit(b, getUnit(b, 'rouillard-5-5')!);
    expect(plan.move.x + plan.move.y).toBeLessThan(10);
  });
  it('le soigneur soigne un allié blessé', () => {
    const b = arena([hero('tobias', P(0, 0)), hero('brune', P(1, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'brune')!.hp = 8;
    const plan = planUnit(b, getUnit(b, 'tobias')!);
    expect(plan.skillId).toBe('baume');
  });
  it('ne propose que des actions valides', () => {
    for (const m of MISSIONS) {
      const b = missionBattle(m.id);
      for (let i = 0; i < 6 && !b.outcome; i++) {
        const acts = nextAiActions(b);
        for (const a of acts) expect(applyAction(b, a).ok).toBe(true);
      }
    }
  });
  it('est déterministe', () => {
    const a = missionBattle('m5');
    const b = cloneBattle(a);
    autoBattle(a);
    autoBattle(b);
    expect(a.turn).toBe(b.turn);
    expect(a.outcome).toBe(b.outcome);
    expect(a.units.map((u) => u.hp)).toEqual(b.units.map((u) => u.hp));
  });
  it('playPhase s’arrête au changement de phase', () => {
    const b = missionBattle('m1');
    playPhase(b);
    expect(b.phase).toBe('rouille');
  });
  it('chaque combat se termine', () => {
    for (const m of MISSIONS) {
      const b = autoBattle(missionBattle(m.id), 200);
      expect(b.outcome, m.id).not.toBeNull();
    }
  });
});
