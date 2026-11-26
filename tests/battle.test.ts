import { describe, expect, it } from 'vitest';
import { applyAction, canAct, cloneBattle, createBattle, getUnit, moveRange, validTargets } from '../src/core/battle';
import { key } from '../src/core/grid';
import { getSkill } from '../src/core/skills';
import { newCampaign } from '../src/core/progression';
import { getMission } from '../src/data/missions';
import { P, arena, foe, hero, missionBattle } from './fixtures';

describe('createBattle', () => {
  it('place l’escouade sur les cases de déploiement', () => {
    const d = newCampaign();
    const m = getMission('m1');
    const b = createBattle(m, ['brune', 'isko'], d.heroes, 'normal');
    expect(b.units.filter((u) => u.team === 'heros')).toHaveLength(2);
    expect(getUnit(b, 'brune')?.pos).toEqual(m.deploy[0]);
    expect(b.turn).toBe(1);
    expect(b.phase).toBe('heros');
  });
  it('la difficulté modifie la Rouille', () => {
    const d = newCampaign();
    const m = getMission('m2');
    const easy = createBattle(m, ['brune'], d.heroes, 'facile');
    const hard = createBattle(m, ['brune'], d.heroes, 'difficile');
    const hpOf = (b: typeof easy) => b.units.filter((u) => u.team === 'rouille').reduce((s, u) => s + u.maxHp, 0);
    expect(hpOf(hard)).toBeGreaterThan(hpOf(easy));
  });
});

describe('déplacement', () => {
  it('se déplace dans la portée puis peut annuler', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    expect(applyAction(b, { type: 'move', unitId: 'brune', to: P(2, 1) }).ok).toBe(true);
    expect(getUnit(b, 'brune')?.pos).toEqual(P(2, 1));
    expect(applyAction(b, { type: 'move', unitId: 'brune', to: P(2, 2) }).ok).toBe(false);
    expect(applyAction(b, { type: 'undoMove', unitId: 'brune' }).ok).toBe(true);
    expect(getUnit(b, 'brune')?.pos).toEqual(P(0, 0));
  });
  it('refuse une case hors de portée', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const r = applyAction(b, { type: 'move', unitId: 'brune', to: P(5, 0) });
    expect(r.ok).toBe(false);
  });
  it('une unité adverse ne peut pas jouer pendant la phase des héros', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    expect(applyAction(b, { type: 'move', unitId: 'rouillard-5-5', to: P(4, 5) }).ok).toBe(false);
  });
  it('moveRange inclut la case actuelle', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    expect(moveRange(b, getUnit(b, 'brune')!).has(key(P(0, 0)))).toBe(true);
  });
  it('atteindre la zone gagne immédiatement', () => {
    const b = arena([hero('sacha', P(0, 0)), foe('rouillard', P(5, 5))], undefined, { type: 'atteindre', zone: [P(3, 0)] });
    const r = applyAction(b, { type: 'move', unitId: 'sacha', to: P(3, 0) });
    expect(r.ok && r.events.some((e) => e.type === 'outcome')).toBe(true);
    expect(b.outcome).toBe('victoire');
  });
});

describe('compétences', () => {
  it('attaque, met en recharge et termine l’unité', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    const r = applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) });
    expect(r.ok).toBe(true);
    const brune = getUnit(b, 'brune')!;
    expect(brune.acted).toBe(true);
    expect(brune.cooldowns.bouclier).toBe(getSkill('bouclier').cooldown);
    expect(canAct(b, brune)).toBe(false);
  });
  it('refuse une compétence en recharge ou une cible invalide', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    getUnit(b, 'brune')!.cooldowns.bouclier = 2;
    expect(applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) }).ok).toBe(false);
    expect(applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'frappe', target: P(3, 3) }).ok).toBe(false);
    expect(applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'tir', target: P(1, 0) }).ok).toBe(false);
  });
  it('coup de bouclier : repousse d’une case', () => {
    const b = arena([hero('brune', P(0, 0)), foe('sentinelle', P(1, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) });
    expect(getUnit(b, 'sentinelle-1-0')?.pos).toEqual(P(2, 0));
  });
  it('coup de bouclier contre un obstacle : choc et étourdissement', () => {
    const b = arena([hero('brune', P(0, 0)), foe('sentinelle', P(1, 0)), foe('rouillard', P(2, 0), 1, 'r2')]);
    const hpBefore = getUnit(b, 'sentinelle-1-0')!.hp;
    const r = applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) });
    const s = getUnit(b, 'sentinelle-1-0')!;
    expect(s.pos).toEqual(P(1, 0));
    expect(s.statuses.some((x) => x.kind === 'etourdi')).toBe(true);
    expect(r.ok && r.events.some((e) => e.type === 'pushed' && e.collided)).toBe(true);
    expect(s.hp).toBeLessThan(hpBefore);
  });
  it('baume : soigne et retire la brûlure', () => {
    const b = arena([hero('tobias', P(0, 0)), hero('brune', P(2, 0)), foe('rouillard', P(5, 5))]);
    const brune = getUnit(b, 'brune')!;
    brune.hp = 10;
    brune.statuses.push({ kind: 'brulure', turns: 2 });
    applyAction(b, { type: 'skill', unitId: 'tobias', skillId: 'baume', target: P(2, 0) });
    expect(brune.hp).toBeGreaterThan(10);
    expect(brune.statuses).toHaveLength(0);
  });
  it('provocation : les ennemis proches sont provoqués, Brune se met en garde', () => {
    const b = arena([hero('brune', P(2, 2)), foe('rouillard', P(2, 4)), foe('rouillard', P(5, 5), 1, 'loin')]);
    applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'provocation', target: P(2, 2) });
    expect(getUnit(b, 'rouillard-2-4')!.statuses[0]).toMatchObject({ kind: 'provoque', sourceId: 'brune' });
    expect(getUnit(b, 'loin')!.statuses).toHaveLength(0);
    expect(getUnit(b, 'brune')!.statuses.some((s) => s.kind === 'garde')).toBe(true);
  });
  it('lanterne : inspire les alliés proches', () => {
    const b = arena([hero('tobias', P(2, 2)), hero('isko', P(3, 2)), hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    applyAction(b, { type: 'skill', unitId: 'tobias', skillId: 'lanterne', target: P(2, 2) });
    expect(getUnit(b, 'isko')!.statuses.some((s) => s.kind === 'inspire')).toBe(true);
    expect(getUnit(b, 'brune')!.statuses).toHaveLength(0);
  });
  it('le KO donne de l’expérience et compte la victime', () => {
    const b = arena([hero('sacha', P(0, 0)), foe('essaim', P(1, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'essaim-1-0')!.hp = 1;
    const r = applyAction(b, { type: 'skill', unitId: 'sacha', skillId: 'lames', target: P(1, 0) });
    expect(r.ok && r.events.some((e) => e.type === 'killed')).toBe(true);
    expect(getUnit(b, 'sacha')!.kills).toBe(1);
    expect(getUnit(b, 'sacha')!.xpGained).toBeGreaterThan(0);
  });
  it('validTargets ne propose que des ennemis pour une attaque', () => {
    const b = arena([hero('brune', P(0, 0)), hero('isko', P(1, 0)), foe('rouillard', P(0, 1))]);
    const t = validTargets(b, getUnit(b, 'brune')!, getSkill('frappe'));
    expect(t).toEqual([P(0, 1)]);
  });
  it('invocation du Colosse : deux essaims apparaissent', () => {
    const b = arena([hero('brune', P(0, 0)), foe('colosse', P(3, 3))]);
    b.phase = 'rouille';
    const r = applyAction(b, { type: 'skill', unitId: 'colosse-3-3', skillId: 'appel', target: P(3, 3) });
    expect(r.ok).toBe(true);
    expect(b.units.filter((u) => u.kind === 'essaim')).toHaveLength(2);
  });
});

describe('phases', () => {
  it('fin de phase : la Rouille joue, puis tour suivant', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    applyAction(b, { type: 'endPhase' });
    expect(b.phase).toBe('rouille');
    applyAction(b, { type: 'endPhase' });
    expect(b.phase).toBe('heros');
    expect(b.turn).toBe(2);
  });
  it('les recharges diminuent au début de la phase propre', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'brune')!.cooldowns.bouclier = 2;
    applyAction(b, { type: 'endPhase' });
    applyAction(b, { type: 'endPhase' });
    expect(getUnit(b, 'brune')!.cooldowns.bouclier).toBe(1);
  });
  it('la brûlure inflige des dégâts au début de la phase', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const r = getUnit(b, 'rouillard-5-5')!;
    r.statuses.push({ kind: 'brulure', turns: 2 });
    const before = r.hp;
    applyAction(b, { type: 'endPhase' });
    expect(r.hp).toBeLessThan(before);
  });
  it('étourdi : l’unité ne peut pas agir, puis récupère', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const r = getUnit(b, 'rouillard-5-5')!;
    r.statuses.push({ kind: 'etourdi', turns: 1 });
    applyAction(b, { type: 'endPhase' });
    expect(canAct(b, r)).toBe(false);
    applyAction(b, { type: 'endPhase' });
    applyAction(b, { type: 'endPhase' });
    expect(canAct(b, r)).toBe(true);
  });
  it('les renforts arrivent au tour prévu', () => {
    const b = missionBattle('m2');
    const before = b.units.length;
    for (let i = 0; i < 4; i++) applyAction(b, { type: 'endPhase' });
    expect(b.turn).toBe(3);
    expect(b.units.length).toBe(before);
    applyAction(b, { type: 'endPhase' });
    expect(b.units.length).toBe(before + 1);
  });
  it('cloneBattle est une copie profonde', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const c = cloneBattle(b);
    c.units[0]!.hp = 1;
    expect(b.units[0]!.hp).not.toBe(1);
  });
  it('aucune action après la fin du combat', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    b.outcome = 'victoire';
    expect(applyAction(b, { type: 'endPhase' }).ok).toBe(false);
  });
});
