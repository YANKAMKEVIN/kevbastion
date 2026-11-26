import { applyAction, canAct, livingUnits, moveRange, validTargets } from './battle';
import { computeDamage, computeHeal, hasStatus } from './combat';
import { distanceField, fromKey, key, manhattan, tileAt, unitAt } from './grid';
import { areaOf, getSkill, isReady, type SkillDef } from './skills';
import type { Action, BattleEvent, BattleState, Pos, Unit } from './types';

export interface Plan {
  unitId: string;
  move: Pos;
  skillId: string | null;
  target: Pos | null;
  score: number;
}

function maxReach(u: Unit): number {
  let r = 1;
  for (const id of u.skills) r = Math.max(r, getSkill(id).range[1]);
  return r;
}

/** Nombre de menaces adverses pouvant frapper une case au prochain tour. */
function threatAt(state: BattleState, u: Unit, p: Pos): number {
  let n = 0;
  for (const o of state.units) {
    if (o.hp <= 0 || o.team === u.team || o.isObject || o.skills.length === 0) continue;
    if (manhattan(o.pos, p) <= o.mov + maxReach(o)) n++;
  }
  return n;
}

function skillScore(state: BattleState, u: Unit, skill: SkillDef, target: Pos): { score: number; hitsTaunter: boolean } {
  const area = areaOf(state.map, skill, u.pos, target);
  const taunter = u.statuses.find((s) => s.kind === 'provoque')?.sourceId;
  let score = 0;
  let hitsTaunter = false;
  if (skill.kind === 'appel') {
    const swarm = livingUnits(state, u.team).filter((x) => x.kind === 'essaim').length;
    return { score: swarm < 3 ? 22 : 0, hitsTaunter: false };
  }
  let allies = 0;
  let foes = 0;
  for (const p of area) {
    const t = unitAt(state.units, p);
    if (!t) continue;
    const ally = t.team === u.team;
    if (t.id === taunter) hitsTaunter = true;
    if (skill.kind === 'soin') {
      if (!ally || t.isObject) continue;
      const heal = computeHeal(u, t, skill);
      const urgency = t.hp / t.maxHp < 0.5 ? 1.6 : 1;
      if (heal >= 4) score += heal * 1.2 * urgency;
      continue;
    }
    if (skill.kind === 'soutien') {
      if (skill.status?.kind === 'inspire' && ally && !t.isObject && !hasStatus(t, 'inspire')) allies++;
      if (skill.status?.kind === 'provoque' && !ally && !t.isObject) foes++;
      continue;
    }
    if (t.id === u.id) continue;
    if (ally && !skill.friendlyFire) continue;
    const dmg = computeDamage(state.map, state.units, u, t, skill).amount;
    const eff = Math.min(dmg, t.hp);
    if (ally) {
      score -= eff * 1.5 + (dmg >= t.hp ? 20 : 0);
      continue;
    }
    let value = eff + (dmg >= t.hp ? 22 + (t.boss ? 30 : 0) : 0);
    if (t.isObject) value = state.objective.type === 'detruire' || state.objective.type === 'proteger' ? value + 14 : eff * 0.3;
    if (!t.isObject) value += (t.atk / Math.max(4, t.def + 4)) * 2;
    if (skill.status?.kind === 'etourdi' && !t.boss && !t.isObject && samePosTarget(t.pos, target)) value += 7;
    if (skill.status?.kind === 'brulure' && !t.isObject) value += 3;
    if (skill.push && !t.isObject) value += 1.5;
    score += value;
  }
  if (allies >= 2) score += allies * 7;
  if (foes >= 1 && u.hp / u.maxHp > 0.5) score += foes * 6;
  return { score, hitsTaunter };
}

function samePosTarget(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

function goals(state: BattleState, u: Unit): Pos[] {
  const obj = state.objective;
  if (u.team === 'heros' && obj.type === 'atteindre') return obj.zone;
  const taunter = u.statuses.find((s) => s.kind === 'provoque')?.sourceId;
  const t = taunter ? state.units.find((x) => x.id === taunter && x.hp > 0) : undefined;
  if (t) return [t.pos];
  const foes = state.units.filter((o) => o.hp > 0 && o.team !== u.team);
  if (u.team === 'heros' && obj.type === 'detruire') {
    const cores = foes.filter((o) => o.isObject);
    if (cores.length > 0) return cores.map((o) => o.pos);
  }
  const real = foes.filter((o) => !o.isObject || (u.team === 'rouille' && obj.type === 'proteger'));
  return (real.length > 0 ? real : foes).map((o) => o.pos);
}

/** Meilleur plan (déplacement + action) pour une unité. */
export function planUnit(state: BattleState, u: Unit): Plan {
  const origin = u.pos;
  const tiles = [...moveRange(state, u).keys()].map(fromKey);
  const taunter = u.statuses.find((s) => s.kind === 'provoque')?.sourceId;
  const cautious = u.team === 'heros' ? (u.hp / u.maxHp < 0.45 ? 4 : 1.2) : u.maxHp < 18 ? 1.5 : 0.6;
  const goalField = distanceField(state.map, goals(state, u), u.flying);
  const zoneMission = u.team === 'heros' && state.objective.type === 'atteindre';
  let best: Plan = { unitId: u.id, move: origin, skillId: null, target: null, score: -Infinity };
  for (const from of tiles) {
    u.pos = from;
    const tile = tileAt(state.map, from);
    let pos = -threatAt(state, u, from) * cautious;
    if (tile) pos += tile.h * 0.8 + (tile.terrain === 'foret' ? 1 : 0) - (tile.terrain === 'marais' ? 1 : 0);
    const dist = goalField.get(key(from)) ?? 40;
    const approach = -dist * (zoneMission ? 4 : 1.2);
    // Action seule : attendre (se rapprocher de l'objectif).
    const idle = pos + approach;
    if (idle > best.score) best = { unitId: u.id, move: from, skillId: null, target: null, score: idle };
    for (const sid of u.skills) {
      if (!isReady(u, sid)) continue;
      const skill = getSkill(sid);
      for (const target of validTargets(state, u, skill, from)) {
        const r = skillScore(state, u, skill, target);
        if (taunter && !r.hitsTaunter) continue;
        if (r.score <= 0.5) continue;
        const total = r.score * 3 + pos + approach * 0.3 + 20;
        if (total > best.score) best = { unitId: u.id, move: from, skillId: sid, target, score: total };
      }
    }
  }
  u.pos = origin;
  return best;
}

/** Prochaines actions de l'IA pour la phase en cours (une unité à la fois), ou fin de phase. */
export function nextAiActions(state: BattleState): Action[] {
  const ready = state.units.filter((u) => canAct(state, u));
  if (ready.length === 0) return [{ type: 'endPhase' }];
  let best: Plan | null = null;
  for (const u of ready) {
    const p = planUnit(state, u);
    if (!best || p.score > best.score) best = p;
  }
  const plan = best as Plan;
  const u = state.units.find((x) => x.id === plan.unitId) as Unit;
  const actions: Action[] = [];
  if (plan.move.x !== u.pos.x || plan.move.y !== u.pos.y) actions.push({ type: 'move', unitId: u.id, to: plan.move });
  if (plan.skillId && plan.target) actions.push({ type: 'skill', unitId: u.id, skillId: plan.skillId, target: plan.target });
  else actions.push({ type: 'wait', unitId: u.id });
  return actions;
}

/** Joue une phase entière (utilisé par le bot et les tests). */
export function playPhase(state: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  const phase = state.phase;
  const turn = state.turn;
  let guard = 0;
  while (!state.outcome && state.phase === phase && state.turn === turn && guard++ < 200) {
    for (const a of nextAiActions(state)) {
      const r = applyAction(state, a);
      if (r.ok) events.push(...r.events);
      if (state.outcome) break;
    }
  }
  return events;
}

/** Simule un combat complet IA contre IA. */
export function autoBattle(state: BattleState, maxPhases = 120): BattleState {
  let n = 0;
  while (!state.outcome && n++ < maxPhases) playPhase(state);
  return state;
}
