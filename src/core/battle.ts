import { computeDamage, computeHeal, hasStatus } from './combat';
import { makeEnemy, makeHero, type HeroProgress } from './factory';
import { DIRS, isStandable, key, manhattan, pathTo, reachable, samePos, tileAt, unitAt } from './grid';
import { checkOutcome, startPhase } from './phases';
import { areaOf, getSkill, isReady, targetTiles, type SkillDef } from './skills';
import { ENEMIES } from '../data/units';
import type { Action, BattleEvent, BattleState, Difficulty, GridMap, HeroId, Pos, Unit } from './types';
import type { MissionDef } from '../data/missions';
import { parseMap } from './grid';
import { hashString } from './rng';

export function createBattle(
  mission: MissionDef,
  squad: readonly HeroId[],
  progress: Readonly<Record<HeroId, HeroProgress>>,
  difficulty: Difficulty,
): BattleState {
  const map: GridMap = parseMap(mission.map);
  const units: Unit[] = [];
  squad.slice(0, mission.deploy.length).forEach((id, i) => {
    const pos = mission.deploy[i] as Pos;
    units.push(makeHero(id, progress[id], pos));
  });
  let n = 0;
  for (const e of mission.enemies) {
    const team = e.team ?? 'rouille';
    units.push(makeEnemy(`${e.kind}-${n++}`, e.kind, e.level, e.pos, difficulty, team));
  }
  return {
    missionId: mission.id,
    map,
    units,
    turn: 1,
    phase: 'heros',
    objective: mission.objective,
    spawns: mission.spawns.map((s) => ({ ...s, pos: { ...s.pos } })),
    outcome: null,
    rngState: hashString(mission.id),
    difficulty,
    nextId: n,
    turnLimit: mission.turnLimit,
  };
}

export function getUnit(state: BattleState, id: string): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

export function livingUnits(state: BattleState, team?: Unit['team']): Unit[] {
  return state.units.filter((u) => u.hp > 0 && (!team || u.team === team));
}

export function canAct(state: BattleState, u: Unit): boolean {
  return !state.outcome && u.hp > 0 && u.team === state.phase && !u.acted && !u.isObject && !hasStatus(u, 'etourdi');
}

export function moveRange(state: BattleState, u: Unit): Map<number, number> {
  if (!canAct(state, u) || u.moved) return new Map([[key(u.pos), 0]]);
  const bonus = hasStatus(u, 'hate') ? 2 : 0;
  return reachable(state.map, state.units, u, u.mov + bonus).cost;
}

/** Cible valide = au moins une unité concernée dans la zone (ou case libre pour les zones). */
export function validTargets(state: BattleState, u: Unit, skill: SkillDef, from: Pos = u.pos): Pos[] {
  return targetTiles(state.map, skill, from).filter((p) => {
    if (skill.targets === 'soi') return true;
    const occupant = unitAt(state.units, p);
    if (skill.targets === 'ennemi') return !!occupant && occupant.team !== u.team;
    if (skill.targets === 'allie') return !!occupant && occupant.team === u.team && !occupant.isObject;
    return true;
  });
}

export type ActionResult = { ok: true; events: BattleEvent[] } | { ok: false; error: string };

export function applyAction(state: BattleState, action: Action): ActionResult {
  if (state.outcome) return { ok: false, error: 'Combat terminé' };
  if (action.type === 'endPhase') {
    const events = endPhase(state);
    return { ok: true, events };
  }
  const u = getUnit(state, action.unitId);
  if (!u || !canAct(state, u)) return { ok: false, error: 'Unité indisponible' };
  switch (action.type) {
    case 'move': {
      if (u.moved) return { ok: false, error: 'Déjà déplacé' };
      const bonus = hasStatus(u, 'hate') ? 2 : 0;
      const reach = reachable(state.map, state.units, u, u.mov + bonus);
      if (!reach.cost.has(key(action.to))) return { ok: false, error: 'Case hors de portée' };
      const path = pathTo(reach, u.pos, action.to);
      u.lastPos = { ...u.pos };
      u.pos = { ...action.to };
      u.moved = true;
      const events: BattleEvent[] = [{ type: 'moved', unitId: u.id, path }];
      const outcome = checkOutcome(state);
      if (outcome) events.push(outcome);
      return { ok: true, events };
    }
    case 'undoMove': {
      if (!u.moved || !u.lastPos) return { ok: false, error: 'Rien à annuler' };
      const from = u.pos;
      u.pos = u.lastPos;
      u.lastPos = null;
      u.moved = false;
      return { ok: true, events: [{ type: 'moved', unitId: u.id, path: [from, u.pos] }] };
    }
    case 'wait':
      u.acted = true;
      u.moved = true;
      return { ok: true, events: [] };
    case 'skill': {
      if (!u.skills.includes(action.skillId)) return { ok: false, error: 'Compétence inconnue' };
      const skill = getSkill(action.skillId);
      if (!isReady(u, skill.id)) return { ok: false, error: 'Compétence en recharge' };
      if (!validTargets(state, u, skill).some((p) => samePos(p, action.target)))
        return { ok: false, error: 'Cible invalide' };
      const events = resolveSkill(state, u, skill, action.target);
      u.acted = true;
      u.moved = true;
      u.lastPos = null;
      if (skill.cooldown > 0) u.cooldowns[skill.id] = skill.cooldown;
      const outcome = checkOutcome(state);
      if (outcome) events.push(outcome);
      return { ok: true, events };
    }
  }
}

function pushDir(from: Pos, to: Pos): Pos {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return { x: Math.sign(dx) || 1, y: 0 };
  return { x: 0, y: Math.sign(dy) };
}

function damage(src: Unit, target: Unit, amount: number, tags: string[], ev: BattleEvent[]): void {
  target.hp = Math.max(0, target.hp - amount);
  ev.push({ type: 'damaged', unitId: target.id, amount, hp: target.hp, tags });
  if (src.team === 'heros' && target.team !== 'heros') src.xpGained += 4;
  if (target.hp <= 0) {
    ev.push({ type: 'killed', unitId: target.id });
    if (src.team !== target.team) {
      src.kills += 1;
      if (src.team === 'heros') src.xpGained += Math.round((ENEMIES[target.kind as keyof typeof ENEMIES]?.xp ?? 15) * 0.6);
    }
  }
}

function addStatus(target: Unit, kind: Unit['statuses'][number]['kind'], turns: number, sourceId?: string): void {
  const existing = target.statuses.find((s) => s.kind === kind);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    if (sourceId) existing.sourceId = sourceId;
  } else target.statuses.push(sourceId ? { kind, turns, sourceId } : { kind, turns });
}

export function resolveSkill(state: BattleState, u: Unit, skill: SkillDef, target: Pos): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const area = areaOf(state.map, skill, u.pos, target);
  ev.push({ type: 'skill', unitId: u.id, skillId: skill.id, target, area });
  if (skill.kind === 'appel') {
    summon(state, u, ev);
    return ev;
  }
  if (skill.selfStatus) {
    addStatus(u, skill.selfStatus.kind, skill.selfStatus.turns);
    ev.push({ type: 'status', unitId: u.id, status: skill.selfStatus.kind });
  }
  // Ordre : du plus loin au plus proche pour que les poussées ne se bloquent pas entre elles.
  const affected = area
    .map((p) => unitAt(state.units, p))
    .filter((t): t is Unit => !!t)
    .sort((a, b) => manhattan(u.pos, b.pos) - manhattan(u.pos, a.pos));
  for (const t of affected) {
    const ally = t.team === u.team;
    if (skill.kind === 'soin') {
      if (!ally || t.isObject) continue;
      const amount = computeHeal(u, t, skill);
      t.hp += amount;
      t.statuses = t.statuses.filter((s) => s.kind !== 'brulure');
      if (u.team === 'heros') u.xpGained += Math.min(8, amount);
      ev.push({ type: 'healed', unitId: t.id, amount, hp: t.hp });
      continue;
    }
    if (skill.kind === 'soutien') {
      if (!skill.status) continue;
      const wantsAlly = skill.status.kind === 'inspire';
      if (wantsAlly !== ally || t.isObject) continue;
      addStatus(t, skill.status.kind, skill.status.turns, skill.status.kind === 'provoque' ? u.id : undefined);
      if (u.team === 'heros') u.xpGained += 4;
      ev.push({ type: 'status', unitId: t.id, status: skill.status.kind });
      continue;
    }
    if (ally && !skill.friendlyFire) continue;
    if (t.id === u.id) continue;
    const res = computeDamage(state.map, state.units, u, t, skill);
    damage(u, t, res.amount, res.tags, ev);
    if (t.hp <= 0) continue;
    if (skill.status && (skill.shape !== 'plus' || samePos(t.pos, target) || skill.status.kind === 'brulure')) {
      if (!t.isObject && !(t.boss && skill.status.kind === 'etourdi')) {
        addStatus(t, skill.status.kind, skill.status.turns);
        ev.push({ type: 'status', unitId: t.id, status: skill.status.kind });
      }
    }
    if (skill.push && !t.isObject && !t.boss) push(state, u, t, skill, ev);
  }
  return ev;
}

function push(state: BattleState, u: Unit, t: Unit, skill: SkillDef, ev: BattleEvent[]): void {
  const d = pushDir(u.pos, t.pos);
  const from = { ...t.pos };
  const dest = { x: t.pos.x + d.x, y: t.pos.y + d.y };
  const tf = tileAt(state.map, from);
  const td = tileAt(state.map, dest);
  const blocked =
    !td || !isStandable(state.map, dest, t.flying) || !!unitAt(state.units, dest) || (!!tf && !t.flying && td.h - tf.h > 1);
  if (blocked) {
    const bump = Math.max(2, Math.round(u.atk * 0.3));
    ev.push({ type: 'pushed', unitId: t.id, from, to: from, collided: true });
    damage(u, t, bump, ['Choc'], ev);
    if (t.hp > 0 && skill.id === 'bouclier') {
      addStatus(t, 'etourdi', 1);
      ev.push({ type: 'status', unitId: t.id, status: 'etourdi' });
    }
    return;
  }
  t.pos = dest;
  ev.push({ type: 'pushed', unitId: t.id, from, to: dest, collided: false });
  if (tf && td && !t.flying && tf.h - td.h >= 2) damage(u, t, 4, ['Chute'], ev);
}

function summon(state: BattleState, u: Unit, ev: BattleEvent[]): void {
  let made = 0;
  for (const d of [...DIRS, { x: 1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }]) {
    if (made >= 2) break;
    const p = { x: u.pos.x + d.x, y: u.pos.y + d.y };
    if (!isStandable(state.map, p, true) || unitAt(state.units, p)) continue;
    const e = makeEnemy(`essaim-${state.nextId++}`, 'essaim', u.level, p, state.difficulty);
    e.acted = true;
    e.moved = true;
    state.units.push(e);
    ev.push({ type: 'spawned', unitId: e.id });
    made++;
  }
}

export function endPhase(state: BattleState): BattleEvent[] {
  const ev: BattleEvent[] = [];
  for (const u of state.units) {
    if (u.team !== state.phase) continue;
    for (const s of u.statuses) s.turns -= 1;
    u.statuses = u.statuses.filter((s) => s.turns > 0);
  }
  if (state.phase === 'heros') {
    state.phase = 'rouille';
  } else {
    state.phase = 'heros';
    state.turn += 1;
  }
  const outcomeAtTurnEnd = checkOutcome(state);
  if (outcomeAtTurnEnd) {
    ev.push(outcomeAtTurnEnd);
    return ev;
  }
  ev.push({ type: 'phase', phase: state.phase, turn: state.turn });
  ev.push(...startPhase(state));
  const outcome = checkOutcome(state);
  if (outcome) ev.push(outcome);
  return ev;
}

/** Copie profonde (pour l'IA, la sauvegarde et les tests). */
export function cloneBattle(state: BattleState): BattleState {
  return structuredClone(state);
}
