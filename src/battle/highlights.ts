import { canAct, moveRange, validTargets } from '../core/battle';
import { key } from '../core/grid';
import { areaOf, getSkill, targetTiles } from '../core/skills';
import type { BattleState, Pos, Unit } from '../core/types';
import { emptyHighlights, type Highlights } from '../render/board';
import { threatTiles } from './info';

export type Mode = 'idle' | 'unit' | 'target' | 'busy';

export interface Selection {
  mode: Mode;
  unit: Unit | undefined;
  skill: string | null;
  pending: Pos | null;
}

export function previewArea(s: BattleState, u: Unit, skillId: string, target: Pos): Pos[] {
  return areaOf(s.map, getSkill(skillId), u.pos, target);
}

/** Surbrillances du plateau selon la sélection courante (pur, sans DOM). */
export function computeHighlights(s: BattleState, sel: Selection): Highlights {
  const hl = emptyHighlights();
  if (s.objective.type === 'atteindre') hl.zone = s.objective.zone;
  const u = sel.unit;
  hl.selected = u?.id ?? null;
  if (u && u.team === 'heros' && sel.mode !== 'busy') {
    if (sel.mode === 'unit' && canAct(s, u) && !u.moved) for (const k of moveRange(s, u).keys()) hl.move.add(k);
    if (sel.mode === 'target' && sel.skill) {
      const sk = getSkill(sel.skill);
      for (const p of targetTiles(s.map, sk, u.pos)) hl.range.add(key(p));
      for (const p of validTargets(s, u, sk)) hl.targetable.add(key(p));
      if (sel.pending) for (const p of previewArea(s, u, sel.skill, sel.pending)) hl.area.add(key(p));
    }
  } else if (u && u.team === 'rouille') {
    for (const k of threatTiles(s, u)) hl.range.add(k);
  }
  return hl;
}
