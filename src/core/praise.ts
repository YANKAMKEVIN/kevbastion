import { HEROES } from '../data/units';
import { MISSIONS, type MissionDef } from '../data/missions';
import type { BattleReport } from './progression';
import type { BattleState } from './types';

/** Titres de victoire : ils changent d'un combat à l'autre. */
export const WIN_TITLES = [
  'Victoire',
  'Rouille repoussée',
  'La lanterne brille',
  'Terrain tenu',
  'Coup de maître',
  'Braises éteintes',
  'La Compagnie triomphe',
  'Phare en vue',
] as const;
export const LOSE_TITLE = 'Défaite';

/** Pourquoi le combat est perdu. */
export type DefeatCause = 'heros' | 'phare' | 'temps';

export interface Praise {
  victory: boolean;
  /** Titre en grand (varie à chaque victoire). */
  title: string;
  /** Une phrase qui nomme la performance, ou ce qui a manqué. */
  line: string;
  /** Ce qui attend le joueur : affiché en dernier. */
  next: string;
}

const pl = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;

/** Titre de victoire, choisi sans hasard d'après le combat (mission, tour, étoiles, nombre de victoires). */
export function victoryTitle(seed: number): string {
  return WIN_TITLES[Math.abs(Math.trunc(seed)) % WIN_TITLES.length] as string;
}

const heroesDown = (s: BattleState): number => s.units.filter((u) => u.team === 'heros' && !u.isObject && u.hp <= 0).length;
const kills = (s: BattleState): number => s.units.reduce((n, u) => n + (u.team === 'heros' ? u.kills : 0), 0);

export function defeatCause(s: BattleState): DefeatCause {
  if (s.units.every((u) => u.team !== 'heros' || u.isObject || u.hp <= 0)) return 'heros';
  if (s.objective.type === 'proteger' && s.units.some((u) => u.team === 'heros' && u.isObject && u.hp <= 0)) return 'phare';
  return 'temps';
}

/** Ce qui a été accompli, dit en une phrase. */
export function performanceLine(s: BattleState): string {
  const o = s.objective;
  const t = s.turn;
  const lead =
    o.type === 'aneantir'
      ? `${pl(kills(s), 'ennemi abattu', 'ennemis abattus')} en ${pl(t, 'tour', 'tours')}`
      : o.type === 'boss'
        ? `Colosse abattu au tour ${t}`
        : o.type === 'detruire'
          ? `Noyaux brisés en ${pl(t, 'tour', 'tours')}`
          : o.type === 'atteindre'
            ? `Sommet atteint en ${pl(t, 'tour', 'tours')}`
            : o.type === 'survivre'
              ? `${pl(o.turns, 'tour tenu', 'tours tenus')} face à la Rouille`
              : `Phare protégé pendant ${pl(o.turns, 'tour', 'tours')}`;
  const down = heroesDown(s);
  return `${lead}, ${down === 0 ? 'sans perdre un héros' : `avec ${pl(down, 'héros', 'héros')} à terre`}.`;
}

const DEFEAT_LINE: Record<DefeatCause, (s: BattleState) => string> = {
  heros: () => 'Tous les héros sont à terre.',
  phare: () => 'Le phare est tombé : il fallait le protéger.',
  temps: (s) => `Temps écoulé : l’objectif était à remplir en ${s.turnLimit} tours.`,
};

/** La prochaine récompense : héros rejoint, mission ouverte, étoile à gagner. */
export function nextReward(s: BattleState, mission: MissionDef, r: BattleReport): string {
  if (!r.victory) return 'Les héros gardent la moitié de l’expérience : renforcez-les au campement.';
  if (r.unlocked) return `Nouveau héros : ${HEROES[r.unlocked].name} rejoint la Compagnie !`;
  const next = MISSIONS.find((m) => m.index === mission.index + 1);
  if (r.firstClear && next) return `Mission ${next.index} ouverte : ${next.name}.`;
  if (r.stars < 3) {
    if (heroesDown(s) > 0) return 'Étoile suivante : finir sans perdre un héros.';
    return `Étoile suivante : finir en ${pl(mission.parTurns, 'tour', 'tours')} ou moins.`;
  }
  if (!next) return 'Les cinq phares brillent de nouveau sur Verdaille.';
  return `Prochaine mission : ${next.name}.`;
}

/** Bilan d'un combat : titre, phrase sur la performance (ou la cause de l'échec), récompense à venir. */
export function praise(s: BattleState, mission: MissionDef, r: BattleReport, victories: number): Praise {
  if (!r.victory) return { victory: false, title: LOSE_TITLE, line: DEFEAT_LINE[defeatCause(s)](s), next: nextReward(s, mission, r) };
  return {
    victory: true,
    title: victoryTitle(mission.index * 3 + s.turn + r.stars + victories),
    line: performanceLine(s),
    next: nextReward(s, mission, r),
  };
}
