import { createBattle } from '../src/core/battle';
import { makeEnemy, makeHero } from '../src/core/factory';
import { parseMap, type MapSource } from '../src/core/grid';
import { defaultProgress, newCampaign } from '../src/core/progression';
import type { BattleState, EnemyId, HeroId, Objective, Pos, Unit } from '../src/core/types';
import { getMission } from '../src/data/missions';

export const P = (x: number, y: number): Pos => ({ x, y });

export const FLAT: MapSource = {
  terrain: ['hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh'],
  heights: ['000000', '000000', '000000', '000000', '000000', '000000'],
};

/** Petit combat sur mesure pour les tests unitaires. */
export function arena(units: Unit[], map: MapSource = FLAT, objective: Objective = { type: 'aneantir' }): BattleState {
  return {
    missionId: 'm1',
    map: parseMap(map),
    units,
    turn: 1,
    phase: 'heros',
    objective,
    spawns: [],
    outcome: null,
    rngState: 1,
    difficulty: 'normal',
    nextId: 100,
    turnLimit: 15,
  };
}

export function hero(id: HeroId, pos: Pos, level = 1): Unit {
  return makeHero(id, { ...defaultProgress(), level }, pos);
}

export function foe(kind: EnemyId, pos: Pos, level = 1, uid = `${kind}-${pos.x}-${pos.y}`): Unit {
  return makeEnemy(uid, kind, level, pos, 'normal');
}

export function missionBattle(id: string): BattleState {
  const d = newCampaign();
  const m = getMission(id);
  const squad: HeroId[] = ['brune', 'isko', 'maelle', 'tobias', 'sacha'];
  return createBattle(m, squad.slice(0, m.squadSize), d.heroes, 'normal');
}
