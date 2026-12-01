import { describe, expect, it } from 'vitest';
import { applyAction, getUnit } from '../src/core/battle';
import { firstGestureDone, guideStep, HAND_PATH, suggestedTile } from '../src/core/guide';
import { manhattan } from '../src/core/grid';
import { arena, foe, hero, missionBattle, P } from './fixtures';

describe('guidage du premier geste', () => {
  it('mission 1 : la main montre d’abord un héros, sur sa case', () => {
    const s = missionBattle('m1');
    const step = guideStep(s, null, false);
    expect(step?.kind).toBe('heros');
    const u = getUnit(s, step?.unitId ?? '');
    expect(u?.team).toBe('heros');
    expect(step?.pos).toEqual(u?.pos);
    expect(step?.text).toContain('Touchez');
  });

  it('le héros choisi, la main montre une case où il peut aller, plus près de l’ennemi', () => {
    const s = missionBattle('m1');
    const id = guideStep(s, null, false)?.unitId ?? '';
    const step = guideStep(s, id, false);
    expect(step?.kind).toBe('case');
    const u = getUnit(s, id);
    if (!u || !step) throw new Error('étape absente');
    expect(step.pos).not.toEqual(u.pos);
    // La case montrée est accessible : le moteur accepte le déplacement.
    expect(applyAction(s, { type: 'move', unitId: id, to: step.pos }).ok).toBe(true);
    expect(firstGestureDone(s)).toBe(true);
    expect(guideStep(s, id, false)).toBeNull();
  });

  it('le geste fait, ou le drapeau posé, plus de main', () => {
    const s = missionBattle('m1');
    expect(guideStep(s, null, true)).toBeNull();
    const id = s.units.find((u) => u.team === 'heros')?.id ?? '';
    expect(applyAction(s, { type: 'wait', unitId: id }).ok).toBe(true);
    expect(firstGestureDone(s)).toBe(true);
    expect(guideStep(s, null, false)).toBeNull();
  });

  it('pas de main pendant la phase de la Rouille, après le premier tour, ni une fois le combat fini', () => {
    const s = missionBattle('m1');
    expect(guideStep({ ...s, phase: 'rouille' }, null, false)).toBeNull();
    expect(guideStep({ ...s, turn: 2 }, null, false)).toBeNull();
    expect(guideStep({ ...s, outcome: 'victoire' }, null, false)).toBeNull();
  });

  it('à la souris, la consigne dit « Cliquez »', () => {
    expect(guideStep(missionBattle('m1'), null, false, false)?.text).toMatch(/^Cliquez/);
  });

  it('case conseillée : la plus proche de l’ennemi, et aucune si le héros est bloqué', () => {
    const b = hero('brune', P(0, 0));
    const s = arena([b, foe('rouillard', P(5, 0))]);
    const t = suggestedTile(s, b);
    expect(t).not.toBeNull();
    expect(manhattan(t ?? P(0, 0), P(5, 0))).toBeLessThan(5);
    const stuck = arena([b, foe('rouillard', P(1, 0)), foe('rouillard', P(0, 1), 1, 'r2')]);
    expect(suggestedTile(stuck, b)).toBeNull();
    // Le seul héros ne peut pas bouger : rien à montrer.
    expect(guideStep(stuck, null, false)).toBeNull();
    // Sans ennemi, la main montre quand même un pas.
    expect(suggestedTile(arena([b]), b)).not.toBeNull();
  });

  it('un héros choisi mais bloqué : la main revient sur un héros qui peut bouger', () => {
    const b = hero('brune', P(0, 0));
    const i = hero('isko', P(4, 4));
    const s = arena([b, i, foe('rouillard', P(1, 0)), foe('rouillard', P(0, 1), 1, 'r2')]);
    const step = guideStep(s, b.id, false);
    expect(step).toMatchObject({ kind: 'heros', unitId: i.id });
  });

  it('la main est un tracé SVG valide', () => {
    expect(HAND_PATH).toMatch(/^M[\d .VvHhLlAaZz-]+z$/);
  });
});
