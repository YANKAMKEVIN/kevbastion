import { describe, expect, it } from 'vitest';
import { cloneBattle, createBattle } from '../src/core/battle';
import { newCampaign } from '../src/core/progression';
import { nextMissionIndex, titleMenu, VERB } from '../src/core/title-menu';
import { getMission } from '../src/data/missions';

describe('accueil : le verbe du jeu et les entrées du menu', () => {
  it('le verbe n’est pas « Jouer » : on tient le rempart', () => {
    expect(VERB).toBe('Tenir le rempart');
  });

  it('nouveau joueur : une grande oriflamme « Tenir le rempart », un seul fanion (Options)', () => {
    const m = titleMenu(newCampaign());
    expect(m.started).toBe(false);
    expect(m.main).toEqual({ action: 'nouvelle', label: VERB, testid: 'nouvelle-partie', confirm: false });
    expect(m.more.map((e) => e.label)).toEqual(['Options']);
  });

  it('combat en cours : « Reprendre le combat », puis Carte, Nouvelle partie (à confirmer) et Options', () => {
    const d = newCampaign();
    d.battle = cloneBattle(createBattle(getMission('m1'), ['brune', 'isko'], d.heroes, 'normal'));
    const m = titleMenu(d);
    expect(m.started).toBe(true);
    expect(m.main).toMatchObject({ action: 'reprendre', label: 'Reprendre le combat', testid: 'reprendre' });
    expect(m.more.map((e) => e.label)).toEqual(['Carte', 'Nouvelle partie', 'Options']);
    expect(m.more.map((e) => e.action)).toEqual(['carte', 'nouvelle', 'options']);
    expect(m.more[1]?.confirm).toBe(true);
  });

  it('campagne entamée : « Mission N » (la première mission ouverte pas encore gagnée), lue en entier par les lecteurs d’écran', () => {
    const d = newCampaign();
    d.missions.m1 = { completed: true, stars: 3, bestTurns: 5 };
    const m = titleMenu(d);
    expect(nextMissionIndex(d)).toBe(2);
    expect(m.main).toMatchObject({ action: 'carte', label: 'Mission 2', testid: 'continuer', aria: 'Continuer la campagne : mission 2' });
    expect(m.more.map((e) => e.label)).toEqual(['Nouvelle partie', 'Options']);
  });

  it('une seule entrée principale, des libellés tous différents, aucun « Jouer »', () => {
    const d = newCampaign();
    d.missions.m1 = { completed: true, stars: 1, bestTurns: 9 };
    for (const m of [titleMenu(newCampaign()), titleMenu(d)]) {
      const labels = [m.main, ...m.more].map((e) => e.label);
      expect(new Set(labels).size).toBe(labels.length);
      expect(labels.some((l) => /jouer/i.test(l))).toBe(false);
    }
  });

  it('tout gagné : la grande oriflamme reste sur la dernière mission', () => {
    const d = newCampaign();
    for (let i = 1; i <= 10; i++) d.missions[`m${i}`] = { completed: true, stars: 3, bestTurns: 5 };
    expect(nextMissionIndex(d)).toBe(10);
  });
});
