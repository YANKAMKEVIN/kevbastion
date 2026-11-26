import { isStandable, manhattan, unitAt } from './grid';
import { makeEnemy } from './factory';
import type { BattleEvent, BattleState, Pos } from './types';

function freeTileNear(state: BattleState, p: Pos): Pos | null {
  for (let r = 0; r <= 3; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const q = { x: p.x + dx, y: p.y + dy };
        if (manhattan(p, q) !== r) continue;
        if (isStandable(state.map, q, false) && !unitAt(state.units, q)) return q;
      }
    }
  }
  return null;
}

/** Début de phase : recharges, brûlures, renforts. */
export function startPhase(state: BattleState): BattleEvent[] {
  const ev: BattleEvent[] = [];
  for (const u of state.units) {
    if (u.team !== state.phase || u.hp <= 0) continue;
    u.moved = false;
    u.acted = false;
    u.lastPos = null;
    for (const k of Object.keys(u.cooldowns)) u.cooldowns[k] = Math.max(0, (u.cooldowns[k] ?? 0) - 1);
    if (u.statuses.some((s) => s.kind === 'brulure')) {
      const amount = Math.max(2, Math.round(u.maxHp * 0.08));
      u.hp = Math.max(0, u.hp - amount);
      ev.push({ type: 'damaged', unitId: u.id, amount, hp: u.hp, tags: ['Brûlure'] });
      if (u.hp <= 0) ev.push({ type: 'killed', unitId: u.id });
    }
  }
  if (state.phase === 'rouille') {
    for (const s of state.spawns.filter((sp) => sp.turn === state.turn)) {
      const p = freeTileNear(state, s.pos);
      if (!p) continue;
      const e = makeEnemy(`${s.kind}-${state.nextId++}`, s.kind, s.level, p, state.difficulty);
      // Les renforts arrivent en fin de phase : ils n'agissent qu'au tour suivant.
      e.moved = true;
      e.acted = true;
      state.units.push(e);
      ev.push({ type: 'spawned', unitId: e.id });
    }
  }
  return ev;
}

export function pendingSpawns(state: BattleState): number {
  return state.spawns.filter((s) => s.turn >= state.turn && !(s.turn === state.turn && state.phase === 'rouille')).length;
}

/** Vérifie victoire / défaite et fige le résultat. */
export function checkOutcome(state: BattleState): BattleEvent | null {
  if (state.outcome) return null;
  const set = (o: 'victoire' | 'defaite'): BattleEvent => {
    state.outcome = o;
    return { type: 'outcome', outcome: o };
  };
  const heroes = state.units.filter((u) => u.team === 'heros' && !u.isObject && u.hp > 0);
  if (heroes.length === 0) return set('defaite');
  const obj = state.objective;
  if (obj.type === 'proteger' && state.units.some((u) => u.team === 'heros' && u.isObject && u.hp <= 0))
    return set('defaite');
  const foes = state.units.filter((u) => u.team === 'rouille' && u.hp > 0);
  switch (obj.type) {
    case 'aneantir':
      if (foes.filter((u) => !u.isObject).length === 0 && pendingSpawns(state) === 0) return set('victoire');
      break;
    case 'boss':
      if (!foes.some((u) => u.boss)) return set('victoire');
      break;
    case 'detruire':
      if (!foes.some((u) => u.isObject)) return set('victoire');
      break;
    case 'atteindre':
      if (heroes.some((h) => obj.zone.some((z) => z.x === h.pos.x && z.y === h.pos.y))) return set('victoire');
      break;
    case 'survivre':
    case 'proteger':
      if (state.phase === 'heros' && state.turn > obj.turns) return set('victoire');
      break;
  }
  const timed = obj.type !== 'survivre' && obj.type !== 'proteger';
  if (timed && state.phase === 'heros' && state.turn > state.turnLimit) return set('defaite');
  return null;
}
