import { canAct, livingUnits, moveRange } from './battle';
import { fromKey, manhattan } from './grid';
import type { BattleState, Pos, Unit } from './types';

/**
 * Premier geste du tout premier combat : une main désigne un héros, puis la case où l'avancer.
 * Le guidage s'arrête dès qu'un héros a bougé ou agi, et ne revient plus (drapeau de la campagne).
 */
export type GuideStep =
  | { kind: 'heros'; unitId: string; pos: Pos; text: string }
  | { kind: 'case'; unitId: string; pos: Pos; text: string }
  | null;

/** Le premier geste est-il fait ? (un héros a bougé ou agi) */
export function firstGestureDone(state: BattleState): boolean {
  return state.units.some((u) => u.team === 'heros' && !u.isObject && (u.moved || u.acted));
}

/** Ennemi vivant le plus proche d'une case (ou null). */
function nearestFoe(state: BattleState, p: Pos): Unit | null {
  let best: Unit | null = null;
  for (const f of livingUnits(state, 'rouille')) {
    if (f.isObject) continue;
    if (!best || manhattan(p, f.pos) < manhattan(p, best.pos)) best = f;
  }
  return best;
}

/** Case conseillée : la plus proche de l'ennemi le plus proche, parmi celles où le héros peut aller (hors sa case). */
export function suggestedTile(state: BattleState, u: Unit): Pos | null {
  const foe = nearestFoe(state, u.pos);
  let best: Pos | null = null;
  let bestScore = Infinity;
  for (const k of moveRange(state, u).keys()) {
    const p = fromKey(k);
    if (p.x === u.pos.x && p.y === u.pos.y) continue;
    // Plus près de l'ennemi d'abord, puis le plus loin du départ (la main montre un vrai pas), puis l'ordre de la grille.
    const score = (foe ? manhattan(p, foe.pos) : 0) * 1000 - manhattan(p, u.pos) * 10 + (p.y * 0.001 + p.x * 0.000001);
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/**
 * Ce que la main doit montrer, d'après l'état du combat et le héros choisi.
 * `touch` : vocabulaire du doigt (« Touchez ») ou de la souris (« Cliquez »).
 */
export function guideStep(state: BattleState, selected: string | null, done: boolean, touch = true): GuideStep {
  if (done || state.outcome || state.phase !== 'heros' || state.turn !== 1 || firstGestureDone(state)) return null;
  const verb = touch ? 'Touchez' : 'Cliquez sur';
  const ready = livingUnits(state, 'heros').filter((u) => !u.isObject && canAct(state, u));
  const sel = ready.find((u) => u.id === selected);
  if (sel) {
    const pos = suggestedTile(state, sel);
    if (pos) return { kind: 'case', unitId: sel.id, pos, text: `${verb} une case turquoise pour avancer` };
  }
  const first = ready.find((u) => suggestedTile(state, u));
  if (!first) return null;
  return { kind: 'heros', unitId: first.id, pos: { ...first.pos }, text: `${verb} un héros pour le choisir` };
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64. */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
