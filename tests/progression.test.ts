import { describe, expect, it } from 'vitest';
import { heroStats } from '../src/core/factory';
import {
  MAX_LEVEL, XP_PER_LEVEL, addXp, applyBattleResult, buyUpgrade, computeStars, defaultProgress, isMissionUnlocked,
  newCampaign, squadFor, totalStars, upgradeCost,
} from '../src/core/progression';
import { MISSIONS, getMission } from '../src/data/missions';
import { missionBattle } from './fixtures';

describe('expérience', () => {
  it('passe de niveau et conserve le reste', () => {
    const p = defaultProgress();
    const r = addXp(p, XP_PER_LEVEL * 2 + 30);
    expect(r).toEqual({ from: 1, to: 3 });
    expect(p.xp).toBe(30);
  });
  it('plafonne au niveau maximum', () => {
    const p = defaultProgress();
    addXp(p, 999999);
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.xp).toBe(0);
  });
  it('ignore l’expérience négative', () => {
    const p = defaultProgress();
    addXp(p, -50);
    expect(p.xp).toBe(0);
  });
  it('les statistiques croissent avec le niveau et les améliorations', () => {
    const base = heroStats('brune', defaultProgress());
    const lv5 = heroStats('brune', { ...defaultProgress(), level: 5 });
    expect(lv5.hp).toBeGreaterThan(base.hp);
    const up = heroStats('brune', { level: 1, xp: 0, upgrades: { vigueur: 2, force: 1, armure: 3 } });
    expect(up.hp).toBe(base.hp + 8);
    expect(up.atk).toBe(base.atk + 1);
    expect(up.def).toBe(base.def + 3);
  });
});

describe('améliorations', () => {
  it('coûtent de plus en plus cher et sont plafonnées', () => {
    const d = newCampaign();
    d.eclats = 1000;
    expect(upgradeCost(0)).toBe(40);
    expect(upgradeCost(2)).toBe(120);
    expect(buyUpgrade(d, 'brune', 'force')).toBe(true);
    expect(buyUpgrade(d, 'brune', 'force')).toBe(true);
    expect(buyUpgrade(d, 'brune', 'force')).toBe(true);
    expect(buyUpgrade(d, 'brune', 'force')).toBe(false);
    expect(d.eclats).toBe(1000 - 40 - 80 - 120);
  });
  it('refusées sans assez d’éclats', () => {
    const d = newCampaign();
    d.eclats = 10;
    expect(buyUpgrade(d, 'isko', 'vigueur')).toBe(false);
    expect(d.eclats).toBe(10);
  });
});

describe('campagne', () => {
  it('seule la première mission est ouverte au départ', () => {
    const d = newCampaign();
    expect(MISSIONS.filter((m) => isMissionUnlocked(d, m)).map((m) => m.id)).toEqual(['m1']);
  });
  it('une victoire ouvre la suite, débloque un héros et rapporte des éclats', () => {
    const d = newCampaign();
    const b = missionBattle('m2');
    b.outcome = 'victoire';
    const r = applyBattleResult(d, b, getMission('m2'));
    expect(r.victory).toBe(true);
    expect(r.unlocked).toBe('maelle');
    expect(d.unlocked).toContain('maelle');
    expect(d.eclats).toBe(r.eclats);
    expect(r.firstClear).toBe(true);
    expect(isMissionUnlocked(d, getMission('m3'))).toBe(true);
  });
  it('une défaite rapporte peu et ne valide rien', () => {
    const d = newCampaign();
    const b = missionBattle('m1');
    b.outcome = 'defaite';
    const r = applyBattleResult(d, b, getMission('m1'));
    expect(r.stars).toBe(0);
    expect(d.missions.m1).toBeUndefined();
    expect(d.stats.defeats).toBe(1);
  });
  it('étoiles : victoire + aucun KO + dans les temps', () => {
    const b = missionBattle('m1');
    b.outcome = 'victoire';
    b.turn = 3;
    expect(computeStars(b, getMission('m1'))).toBe(3);
    b.turn = 12;
    expect(computeStars(b, getMission('m1'))).toBe(2);
    b.units[0]!.hp = 0;
    expect(computeStars(b, getMission('m1'))).toBe(1);
  });
  it('le meilleur score d’étoiles est conservé', () => {
    const d = newCampaign();
    d.missions.m1 = { completed: true, stars: 3, bestTurns: 3 };
    const b = missionBattle('m1');
    b.outcome = 'victoire';
    b.turn = 14;
    b.units[0]!.hp = 0;
    applyBattleResult(d, b, getMission('m1'));
    expect(d.missions.m1?.stars).toBe(3);
    expect(totalStars(d)).toBe(3);
  });
  it('squadFor complète l’escouade avec les héros débloqués', () => {
    const d = newCampaign();
    d.unlocked = ['brune', 'isko', 'maelle', 'tobias', 'sacha'];
    d.squad = ['sacha'];
    const s = squadFor(d, getMission('m5'));
    expect(s).toHaveLength(4);
    expect(s[0]).toBe('sacha');
    expect(squadFor(d, getMission('m1'))).toHaveLength(2);
  });
});
