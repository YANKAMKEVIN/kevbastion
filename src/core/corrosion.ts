import type { BattleState } from './types';

/** Part du cadre déjà rongée au premier tour : la Rouille est là dès le début, aux coins. */
export const CORROSION_MIN = 0.12;
/** Ce que la phase de la Rouille ajoute pendant qu'elle avance. */
export const CORROSION_PHASE = 0.3;

/**
 * Avancée de la Rouille sur les bords de l'écran, de 0 (cadre net) à 1 (cadre rongé).
 * Purement décoratif : elle gagne à mesure que les tours passent, bondit pendant sa phase,
 * se retire à la victoire et couvre tout le cadre à la défaite. Aucune règle n'en dépend.
 */
export function corrosion(s: Pick<BattleState, 'turn' | 'turnLimit' | 'phase' | 'outcome' | 'objective'>): number {
  if (s.outcome === 'victoire') return 0;
  if (s.outcome === 'defaite') return 1;
  const o = s.objective;
  const last = o.type === 'survivre' || o.type === 'proteger' ? o.turns : s.turnLimit;
  const elapsed = last > 1 ? Math.min(1, Math.max(0, (s.turn - 1) / (last - 1))) : 1;
  const level = CORROSION_MIN + (1 - CORROSION_MIN - CORROSION_PHASE) * elapsed + (s.phase === 'rouille' ? CORROSION_PHASE : 0);
  return Math.round(Math.min(1, level) * 100) / 100;
}
