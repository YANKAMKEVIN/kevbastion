import { isMissionUnlocked, type CampaignData } from './progression';
import { MISSIONS } from '../data/missions';

/** Le verbe du jeu : on ne « joue » pas, on tient le rempart. */
export const VERB = 'Tenir le rempart';

export type TitleAction = 'nouvelle' | 'reprendre' | 'carte' | 'options';

export interface TitleEntry {
  action: TitleAction;
  label: string;
  /** Repère des tests de bout en bout (et des applis natives). */
  testid?: string;
  /** Libellé lu par les lecteurs d'écran quand le texte seul ne suffit pas. */
  aria?: string;
  /** Demander confirmation avant d'agir (une partie serait remplacée). */
  confirm?: boolean;
}

export interface TitleMenu {
  started: boolean;
  /** La grande oriflamme, sous le pouce : une seule. */
  main: TitleEntry;
  /** Les fanions discrets, dessous. */
  more: TitleEntry[];
}

/** Numéro de la première mission ouverte et pas encore gagnée (la dernière si tout est gagné). */
export function nextMissionIndex(d: CampaignData): number {
  const open = MISSIONS.filter((m) => isMissionUnlocked(d, m));
  return (open.find((m) => !d.missions[m.id]?.completed) ?? open[open.length - 1] ?? MISSIONS[0])?.index ?? 1;
}

/**
 * Entrées de l'accueil : « Tenir le rempart » la première fois, puis « Reprendre le combat » ou « Mission N ».
 * Le reste (carte, nouvelle partie, options) passe en fanions.
 */
export function titleMenu(d: CampaignData): TitleMenu {
  const started = Object.keys(d.missions).length > 0 || d.battle !== null;
  const fresh: TitleEntry = { action: 'nouvelle', label: started ? 'Nouvelle partie' : VERB, testid: 'nouvelle-partie', confirm: started };
  const options: TitleEntry = { action: 'options', label: 'Options' };
  if (!started) return { started, main: fresh, more: [options] };
  if (d.battle) {
    return {
      started,
      main: { action: 'reprendre', label: 'Reprendre le combat', testid: 'reprendre' },
      // Un combat en cours n'empêche pas de revenir à la carte.
      more: [{ action: 'carte', label: 'Carte', testid: 'continuer' }, fresh, options],
    };
  }
  const next = nextMissionIndex(d);
  return {
    started,
    main: { action: 'carte', label: `Mission ${next}`, testid: 'continuer', aria: `Continuer la campagne : mission ${next}` },
    more: [fresh, options],
  };
}
