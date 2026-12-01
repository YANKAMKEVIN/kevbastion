import { describe, expect, it } from 'vitest';
import { applyBattleResult, newCampaign, type BattleReport } from '../src/core/progression';
import { defeatCause, nextReward, performanceLine, praise, victoryTitle, WIN_TITLES, LOSE_TITLE } from '../src/core/praise';
import type { BattleState, Objective } from '../src/core/types';
import { getMission } from '../src/data/missions';
import { missionBattle } from './fixtures';

/** Combat terminé : ennemis vaincus (victoire) ou héros à terre (défaite), au tour voulu. */
function ended(id: string, outcome: 'victoire' | 'defaite', turn = 3): BattleState {
  const s = missionBattle(id);
  s.turn = turn;
  s.outcome = outcome;
  for (const u of s.units) if (u.team === 'rouille' && outcome === 'victoire') u.hp = 0;
  return s;
}
const report = (s: BattleState, id: string, data = newCampaign()): BattleReport => applyBattleResult(data, s, getMission(id));

describe('bilan qui félicite (praise)', () => {
  it('6 à 8 titres de victoire, tous différents, et ils varient d’un combat à l’autre', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    const seen = new Set(Array.from({ length: 20 }, (_, i) => victoryTitle(i)));
    expect(seen.size).toBe(WIN_TITLES.length);
    expect(victoryTitle(-3)).toBe(victoryTitle(3));
  });

  it('la phrase nomme la performance : ennemis abattus, tours, héros perdus', () => {
    const s = ended('m1', 'victoire', 4);
    s.units.filter((u) => u.team === 'heros')[0]!.kills = 2;
    expect(performanceLine(s)).toBe('2 ennemis abattus en 4 tours, sans perdre un héros.');
    s.units.filter((u) => u.team === 'heros')[0]!.hp = 0;
    s.units.filter((u) => u.team === 'heros')[0]!.kills = 1;
    expect(performanceLine(s)).toBe('1 ennemi abattu en 4 tours, avec 1 héros à terre.');
  });

  it('chaque objectif a sa phrase', () => {
    const s = ended('m1', 'victoire', 1);
    const line = (o: Objective) => performanceLine({ ...s, objective: o });
    expect(line({ type: 'boss' })).toMatch(/^Colosse abattu au tour 1/);
    expect(line({ type: 'detruire' })).toMatch(/^Noyaux brisés en 1 tour,/);
    expect(line({ type: 'atteindre', zone: [] })).toMatch(/^Sommet atteint/);
    expect(line({ type: 'survivre', turns: 6 })).toMatch(/^6 tours tenus/);
    expect(line({ type: 'proteger', turns: 5 })).toMatch(/^Phare protégé pendant 5 tours/);
  });

  it('la prochaine récompense : héros qui rejoint, mission ouverte, étoile à gagner, fin de campagne', () => {
    const m1 = ended('m1', 'victoire', 3);
    const r1 = report(m1, 'm1');
    expect(nextReward(m1, getMission('m1'), r1)).toBe('Mission 2 ouverte : Les arches moussues.');
    const m2 = ended('m2', 'victoire', 3);
    expect(nextReward(m2, getMission('m2'), report(m2, 'm2'))).toMatch(/^Nouveau héros : Maëlle/);
    // Déjà gagnée : l'étoile manquante.
    const again = ended('m1', 'victoire', 9);
    const data = newCampaign();
    report(ended('m1', 'victoire', 3), 'm1', data);
    const r = report(again, 'm1', data);
    expect(r.stars).toBe(2);
    expect(nextReward(again, getMission('m1'), r)).toBe('Étoile suivante : finir en 5 tours ou moins.');
    again.units.find((u) => u.team === 'heros')!.hp = 0;
    expect(nextReward(again, getMission('m1'), { ...r, stars: 1 })).toBe('Étoile suivante : finir sans perdre un héros.');
    expect(nextReward(again, getMission('m1'), { ...r, stars: 3 })).toBe('Prochaine mission : Les arches moussues.');
    const last = ended('m10', 'victoire', 3);
    expect(nextReward(last, getMission('m10'), { ...r, stars: 3 })).toMatch(/phares brillent/);
  });

  it('défaite : courte, elle dit pourquoi', () => {
    const dead = ended('m1', 'defaite');
    for (const u of dead.units) if (u.team === 'heros') u.hp = 0;
    expect(defeatCause(dead)).toBe('heros');
    const p = praise(dead, getMission('m1'), report(dead, 'm1'), 0);
    expect(p).toMatchObject({ victory: false, title: LOSE_TITLE, line: 'Tous les héros sont à terre.' });
    expect(p.next).toMatch(/moitié de l’expérience/);
    const late = ended('m1', 'defaite', 16);
    expect(defeatCause(late)).toBe('temps');
    expect(praise(late, getMission('m1'), report(late, 'm1'), 0).line).toBe('Temps écoulé : l’objectif était à remplir en 15 tours.');
  });

  it('défaite : le phare est tombé', () => {
    const id = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'].find((m) => getMission(m).objective.type === 'proteger');
    if (!id) throw new Error('aucune mission « protéger le phare »');
    const s = ended(id, 'defaite');
    const phare = s.units.find((u) => u.team === 'heros' && u.isObject);
    if (phare) phare.hp = 0;
    expect(defeatCause(s)).toBe('phare');
    expect(praise(s, getMission(id), report(s, id), 0).line).toMatch(/^Le phare est tombé/);
  });

  it('victoire : titre de la liste, phrase et récompense', () => {
    const s = ended('m1', 'victoire', 3);
    const p = praise(s, getMission('m1'), report(s, 'm1'), 1);
    expect(p.victory).toBe(true);
    expect(WIN_TITLES).toContain(p.title);
    expect(p.line).toMatch(/en 3 tours/);
    expect(p.next).toMatch(/^Mission 2/);
  });
});
