import { nextAiActions } from './ai';
import { applyAction, createBattle, type ActionResult } from './battle';
import type { HeroProgress } from './factory';
import { hashString } from './rng';
import type { Action, BattleState, Difficulty, HeroId } from './types';
import { getMission } from '../data/missions';

/**
 * Journal de combat : la configuration de départ et la suite des actions acceptées.
 * Le moteur étant déterministe, rejouer le journal reproduit exactement l'état final.
 */
export interface BattleLog {
  version: 1;
  missionId: string;
  difficulty: Difficulty;
  squad: HeroId[];
  progress: Record<HeroId, HeroProgress>;
  actions: Action[];
}

export function startLog(
  missionId: string,
  squad: readonly HeroId[],
  progress: Readonly<Record<HeroId, HeroProgress>>,
  difficulty: Difficulty,
): { state: BattleState; log: BattleLog } {
  const log: BattleLog = {
    version: 1,
    missionId,
    difficulty,
    squad: [...squad],
    progress: structuredClone(progress) as Record<HeroId, HeroProgress>,
    actions: [],
  };
  return { state: createBattle(getMission(missionId), squad, progress, difficulty), log };
}

/** Applique une action et ne la consigne que si le moteur l'accepte. */
export function record(state: BattleState, log: BattleLog, action: Action): ActionResult {
  const r = applyAction(state, action);
  if (r.ok) log.actions.push(structuredClone(action));
  return r;
}

/** Fait jouer l'IA des deux côtés en consignant chaque action (bot de test). */
export function autoRecord(state: BattleState, log: BattleLog, maxActions = 4000): BattleState {
  let n = 0;
  while (!state.outcome && n < maxActions) {
    for (const a of nextAiActions(state)) {
      n++;
      record(state, log, a);
      if (state.outcome) break;
    }
  }
  return state;
}

/** Rejoue un journal depuis le début ; lève une erreur si une action n'est plus valide (désynchronisation). */
export function replayLog(log: BattleLog, upTo = log.actions.length): BattleState {
  return replayFrom(createBattle(getMission(log.missionId), log.squad, log.progress, log.difficulty), log.actions, upTo);
}

/**
 * Rejoue des actions à partir d'un instantané (début de combat ou reprise d'une sauvegarde).
 * L'instantané n'est pas modifié ; lève une erreur en cas de désynchronisation.
 */
export function replayFrom(start: BattleState, actions: readonly Action[], upTo = actions.length): BattleState {
  const state = structuredClone(start);
  for (let i = 0; i < upTo; i++) {
    const a = actions[i] as Action;
    const r = applyAction(state, a);
    if (!r.ok) throw new Error(`Rejeu désynchronisé à l'action ${i} (${a.type}) : ${r.error}`);
  }
  return state;
}

/** Empreinte stable d'un état de combat (comparaison rapide de deux parties). */
export function fingerprint(state: BattleState): number {
  return hashString(JSON.stringify(state));
}
