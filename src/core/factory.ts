import { ENEMIES, HEROES } from '../data/units';
import type { Difficulty, EnemyId, HeroId, Pos, Team, Unit } from './types';

export interface HeroProgress {
  level: number;
  xp: number;
  upgrades: { vigueur: number; force: number; armure: number };
}

export const DIFFICULTY_MULT: Record<Difficulty, number> = { facile: 0.8, normal: 1, difficile: 1.25 };

export function heroStats(id: HeroId, prog: HeroProgress): { hp: number; atk: number; def: number; mov: number } {
  const d = HEROES[id];
  const l = prog.level - 1;
  return {
    hp: Math.floor(d.base.hp + d.growth.hp * l) + prog.upgrades.vigueur * 4,
    atk: Math.floor(d.base.atk + d.growth.atk * l) + prog.upgrades.force,
    def: Math.floor(d.base.def + d.growth.def * l) + prog.upgrades.armure,
    mov: d.base.mov,
  };
}

function blank(id: string, kind: Unit['kind'], team: Team, pos: Pos): Unit {
  return {
    id, kind, team, pos: { ...pos }, hp: 1, maxHp: 1, atk: 0, def: 0, mov: 0, level: 1,
    statuses: [], cooldowns: {}, moved: false, acted: false, lastPos: null,
    flying: false, isObject: false, boss: false, skills: [], xpGained: 0, kills: 0,
  };
}

export function makeHero(id: HeroId, prog: HeroProgress, pos: Pos): Unit {
  const s = heroStats(id, prog);
  const u = blank(id, id, 'heros', pos);
  Object.assign(u, { hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, mov: s.mov, level: prog.level });
  u.skills = [...HEROES[id].skills];
  return u;
}

export function makeEnemy(
  uid: string,
  kind: EnemyId,
  level: number,
  pos: Pos,
  difficulty: Difficulty,
  team: Team = 'rouille',
): Unit {
  const d = ENEMIES[kind];
  const scale = 1 + (level - 1) * 0.12;
  const diff = d.isObject && team === 'heros' ? 1 : DIFFICULTY_MULT[difficulty];
  const u = blank(uid, kind, team, pos);
  const hp = Math.round(d.base.hp * scale * diff);
  Object.assign(u, {
    hp, maxHp: hp,
    atk: Math.round(d.base.atk * scale * (diff > 1 ? 1.1 : diff < 1 ? 0.9 : 1)),
    def: Math.round(d.base.def + (level - 1) * 0.5),
    mov: d.base.mov, level,
    flying: !!d.flying, isObject: !!d.isObject, boss: !!d.boss,
  });
  u.skills = [...d.skills];
  return u;
}
