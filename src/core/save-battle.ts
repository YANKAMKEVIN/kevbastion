import { ENEMIES, HEROES } from '../data/units';
import { MISSIONS } from '../data/missions';
import { SKILLS } from './skills';
import type { BattleState, Objective, Pos, Spawn, Status, StatusKind, Tile, Unit } from './types';

/**
 * Validation profonde d'un combat en cours lu depuis la sauvegarde.
 * Un combat abîmé ne doit jamais faire planter la reprise : s'il est incohérent
 * on l'abandonne (null) et la campagne reste intacte.
 */

const TERRAINS = new Set(['herbe', 'pierre', 'sable', 'foret', 'eau', 'marais', 'cuivre', 'vide']);
const PROPS = new Set(['arbre', 'pin', 'rocher', 'pilier', 'caisse', 'cristal', 'brasero', 'tuyau', 'phare']);
const STATUSES = new Set<StatusKind>(['provoque', 'etourdi', 'brulure', 'garde', 'inspire', 'hate']);
const KINDS = new Set<string>([...Object.keys(HEROES), ...Object.keys(ENEMIES)]);

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function pos(v: unknown, w: number, h: number): Pos | null {
  if (!isRec(v) || !isInt(v.x) || !isInt(v.y)) return null;
  if (v.x < 0 || v.y < 0 || v.x >= w || v.y >= h) return null;
  return { x: v.x, y: v.y };
}

function tile(v: unknown): Tile | null {
  if (!isRec(v) || typeof v.terrain !== 'string' || !TERRAINS.has(v.terrain)) return null;
  if (!isInt(v.h) || v.h < 0 || v.h > 3) return null;
  if (v.prop !== null && (typeof v.prop !== 'string' || !PROPS.has(v.prop))) return null;
  return { terrain: v.terrain as Tile['terrain'], h: v.h, prop: v.prop as Tile['prop'] };
}

function statuses(v: unknown): Status[] {
  if (!Array.isArray(v)) return [];
  const out: Status[] = [];
  for (const s of v) {
    if (!isRec(s) || !STATUSES.has(s.kind as StatusKind) || !isInt(s.turns) || s.turns <= 0) continue;
    const st: Status = { kind: s.kind as StatusKind, turns: Math.min(s.turns, 9) };
    if (typeof s.sourceId === 'string') st.sourceId = s.sourceId;
    out.push(st);
  }
  return out;
}

function unit(v: unknown, w: number, h: number): Unit | null {
  if (!isRec(v) || typeof v.id !== 'string' || typeof v.kind !== 'string' || !KINDS.has(v.kind)) return null;
  if (v.team !== 'heros' && v.team !== 'rouille') return null;
  const p = pos(v.pos, w, h);
  if (!p || !isNum(v.maxHp) || v.maxHp <= 0 || !isNum(v.hp) || !isNum(v.atk) || !isNum(v.def) || !isInt(v.mov)) return null;
  if (!Array.isArray(v.skills) || !v.skills.every((s) => typeof s === 'string' && s in SKILLS)) return null;
  const cooldowns: Record<string, number> = {};
  if (isRec(v.cooldowns))
    for (const [k, c] of Object.entries(v.cooldowns)) if (k in SKILLS && isInt(c)) cooldowns[k] = Math.max(0, Math.min(9, c));
  return {
    id: v.id,
    kind: v.kind as Unit['kind'],
    team: v.team,
    pos: p,
    hp: Math.max(0, Math.min(v.maxHp, Math.round(v.hp))),
    maxHp: v.maxHp,
    atk: v.atk,
    def: v.def,
    mov: Math.max(0, Math.min(9, v.mov)),
    level: isInt(v.level) ? Math.max(1, v.level) : 1,
    statuses: statuses(v.statuses),
    cooldowns,
    moved: v.moved === true,
    acted: v.acted === true,
    lastPos: pos(v.lastPos, w, h),
    flying: v.flying === true,
    isObject: v.isObject === true,
    boss: v.boss === true,
    skills: [...(v.skills as string[])],
    xpGained: isInt(v.xpGained) ? Math.max(0, v.xpGained) : 0,
    kills: isInt(v.kills) ? Math.max(0, v.kills) : 0,
  };
}

function objective(v: unknown, w: number, h: number): Objective | null {
  if (!isRec(v)) return null;
  switch (v.type) {
    case 'aneantir':
    case 'boss':
    case 'detruire':
      return { type: v.type };
    case 'survivre':
    case 'proteger':
      return isInt(v.turns) && v.turns > 0 ? { type: v.type, turns: v.turns } : null;
    case 'atteindre': {
      if (!Array.isArray(v.zone)) return null;
      const zone = v.zone.map((z) => pos(z, w, h));
      return zone.length > 0 && zone.every((z) => z) ? { type: 'atteindre', zone: zone as Pos[] } : null;
    }
    default:
      return null;
  }
}

export function sanitizeBattle(raw: unknown): BattleState | null {
  if (!isRec(raw) || typeof raw.missionId !== 'string' || !MISSIONS.some((m) => m.id === raw.missionId)) return null;
  const map = raw.map;
  if (!isRec(map) || !isInt(map.width) || !isInt(map.height) || map.width <= 0 || map.height <= 0) return null;
  const { width: w, height: h } = map;
  if (!Array.isArray(map.tiles) || map.tiles.length !== w * h) return null;
  const tiles = map.tiles.map(tile);
  if (tiles.some((t) => !t)) return null;
  if (!Array.isArray(raw.units)) return null;
  const units = raw.units.map((u) => unit(u, w, h));
  if (units.length === 0 || units.some((u) => !u)) return null;
  const ids = new Set(units.map((u) => (u as Unit).id));
  if (ids.size !== units.length) return null;
  const obj = objective(raw.objective, w, h);
  if (!obj || !isInt(raw.turn) || raw.turn < 1 || (raw.phase !== 'heros' && raw.phase !== 'rouille')) return null;
  // Un combat déjà terminé n'a rien à reprendre.
  if (raw.outcome !== null && raw.outcome !== undefined) return null;
  if (raw.difficulty !== 'facile' && raw.difficulty !== 'normal' && raw.difficulty !== 'difficile') return null;
  const spawns: Spawn[] = [];
  if (Array.isArray(raw.spawns))
    for (const s of raw.spawns) {
      const p = isRec(s) ? pos(s.pos, w, h) : null;
      if (!isRec(s) || !p || !isInt(s.turn) || typeof s.kind !== 'string' || !(s.kind in ENEMIES) || !isInt(s.level)) return null;
      spawns.push({ turn: s.turn, kind: s.kind as Spawn['kind'], pos: p, level: s.level });
    }
  return {
    missionId: raw.missionId,
    map: { width: w, height: h, tiles: tiles as Tile[] },
    units: units as Unit[],
    turn: raw.turn,
    phase: raw.phase,
    objective: obj,
    spawns,
    outcome: null,
    rngState: isInt(raw.rngState) ? raw.rngState : 0,
    difficulty: raw.difficulty,
    nextId: isInt(raw.nextId) && raw.nextId >= 0 ? raw.nextId : units.length + 100,
    turnLimit: isInt(raw.turnLimit) && raw.turnLimit > 0 ? raw.turnLimit : 99,
  };
}
