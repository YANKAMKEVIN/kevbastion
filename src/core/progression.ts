import { HERO_ORDER } from '../data/units';
import { MISSIONS, type MissionDef } from '../data/missions';
import type { HeroProgress } from './factory';
import type { BattleState, Difficulty, HeroId } from './types';

export const XP_PER_LEVEL = 100;
export const MAX_LEVEL = 12;
export const MAX_UPGRADE = 3;
export type UpgradeKind = keyof HeroProgress['upgrades'];

export interface MissionRecord {
  completed: boolean;
  stars: number;
  bestTurns: number | null;
}

export interface Settings {
  volume: number;
  music: number;
  speed: 1 | 2 | 3;
  difficulty: Difficulty;
  showGrid: boolean;
}

export interface CampaignData {
  heroes: Record<HeroId, HeroProgress>;
  unlocked: HeroId[];
  missions: Record<string, MissionRecord>;
  eclats: number;
  squad: HeroId[];
  settings: Settings;
  stats: { victories: number; defeats: number; kills: number; playSeconds: number };
  /** Combat en cours, pour reprendre après une fermeture. */
  battle: BattleState | null;
  seenTutorial: boolean;
}

export function defaultProgress(): HeroProgress {
  return { level: 1, xp: 0, upgrades: { vigueur: 0, force: 0, armure: 0 } };
}

export function newCampaign(): CampaignData {
  const heroes = Object.fromEntries(HERO_ORDER.map((h) => [h, defaultProgress()])) as Record<HeroId, HeroProgress>;
  return {
    heroes,
    unlocked: ['brune', 'isko'],
    missions: {},
    eclats: 0,
    squad: ['brune', 'isko'],
    settings: { volume: 0.7, music: 0.5, speed: 1, difficulty: 'normal', showGrid: true },
    stats: { victories: 0, defeats: 0, kills: 0, playSeconds: 0 },
    battle: null,
    seenTutorial: false,
  };
}

export function isMissionUnlocked(data: CampaignData, m: MissionDef): boolean {
  if (m.index === 1) return true;
  const prev = MISSIONS.find((x) => x.index === m.index - 1);
  return !!prev && !!data.missions[prev.id]?.completed;
}

export function addXp(p: HeroProgress, amount: number): { from: number; to: number } {
  const from = p.level;
  p.xp += Math.max(0, Math.round(amount));
  while (p.level < MAX_LEVEL && p.xp >= XP_PER_LEVEL) {
    p.xp -= XP_PER_LEVEL;
    p.level += 1;
  }
  if (p.level >= MAX_LEVEL) p.xp = 0;
  return { from, to: p.level };
}

export function upgradeCost(rank: number): number {
  return 40 * (rank + 1);
}

export function buyUpgrade(data: CampaignData, hero: HeroId, kind: UpgradeKind): boolean {
  const p = data.heroes[hero];
  const rank = p.upgrades[kind];
  if (rank >= MAX_UPGRADE) return false;
  const cost = upgradeCost(rank);
  if (data.eclats < cost) return false;
  data.eclats -= cost;
  p.upgrades[kind] = rank + 1;
  return true;
}

export function computeStars(battle: BattleState, mission: MissionDef): number {
  if (battle.outcome !== 'victoire') return 0;
  let stars = 1;
  if (battle.units.every((u) => u.team !== 'heros' || u.isObject || u.hp > 0)) stars++;
  if (battle.turn <= mission.parTurns) stars++;
  return stars;
}

export interface BattleReport {
  victory: boolean;
  stars: number;
  eclats: number;
  firstClear: boolean;
  unlocked: HeroId | null;
  xp: { hero: HeroId; gained: number; from: number; to: number }[];
}

/** Intègre le résultat d'un combat à la campagne. */
export function applyBattleResult(data: CampaignData, battle: BattleState, mission: MissionDef): BattleReport {
  const victory = battle.outcome === 'victoire';
  const stars = computeStars(battle, mission);
  const prev = data.missions[mission.id];
  const firstClear = victory && !prev?.completed;
  const xp: BattleReport['xp'] = [];
  for (const u of battle.units) {
    if (u.team !== 'heros' || u.isObject) continue;
    const hero = u.kind as HeroId;
    const p = data.heroes[hero];
    const gained = Math.round((u.xpGained + (victory ? 20 : 0)) * (victory ? 1 : 0.5));
    const lv = addXp(p, gained);
    xp.push({ hero, gained, ...lv });
    data.stats.kills += u.kills;
  }
  let eclats = 0;
  let unlocked: HeroId | null = null;
  if (victory) {
    eclats = 40 + stars * 15 + (firstClear ? 30 : 0);
    data.stats.victories++;
    data.missions[mission.id] = {
      completed: true,
      stars: Math.max(prev?.stars ?? 0, stars),
      bestTurns: Math.min(prev?.bestTurns ?? Infinity, battle.turn),
    };
    if (mission.unlocks && !data.unlocked.includes(mission.unlocks)) {
      data.unlocked.push(mission.unlocks);
      unlocked = mission.unlocks;
      if (data.squad.length < 4) data.squad.push(mission.unlocks);
    }
  } else {
    eclats = 10;
    data.stats.defeats++;
  }
  data.eclats += eclats;
  data.battle = null;
  return { victory, stars, eclats, firstClear, unlocked, xp };
}

/** Escouade valide pour une mission : héros débloqués, sans doublon, complétée si besoin. */
export function squadFor(data: CampaignData, mission: MissionDef): HeroId[] {
  const pool = HERO_ORDER.filter((h) => data.unlocked.includes(h));
  const chosen = data.squad.filter((h, i, arr) => pool.includes(h) && arr.indexOf(h) === i);
  for (const h of pool) if (chosen.length < mission.squadSize && !chosen.includes(h)) chosen.push(h);
  return chosen.slice(0, Math.min(mission.squadSize, mission.deploy.length));
}

export function totalStars(data: CampaignData): number {
  return Object.values(data.missions).reduce((s, m) => s + m.stars, 0);
}
