import type { EnemyId, HeroId } from '../core/types';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  mov: number;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  bio: string;
  color: string;
  base: BaseStats;
  /** Gain par niveau. */
  growth: { hp: number; atk: number; def: number };
  skills: string[];
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  base: BaseStats;
  skills: string[];
  flying?: boolean;
  isObject?: boolean;
  boss?: boolean;
  /** Récompense d'expérience pour l'avoir vaincu. */
  xp: number;
}

export const HEROES: Record<HeroId, HeroDef> = {
  brune: {
    id: 'brune', name: 'Brune', title: 'la Bastion', color: '#B8402F',
    bio: 'Chevalière de la Lanterne, elle tient la ligne quoi qu’il arrive.',
    base: { hp: 36, atk: 9, def: 6, mov: 3 }, growth: { hp: 4, atk: 1, def: 1 },
    skills: ['frappe', 'bouclier', 'provocation'],
  },
  isko: {
    id: 'isko', name: 'Isko', title: 'l’Éclaireur', color: '#2E8C88',
    bio: 'Archer des forêts dorées, il voit loin et tire plus loin encore.',
    base: { hp: 24, atk: 11, def: 3, mov: 4 }, growth: { hp: 2, atk: 1.2, def: 0.4 },
    skills: ['tir', 'percant', 'volee'],
  },
  maelle: {
    id: 'maelle', name: 'Maëlle', title: 'l’Arcaniste des marées', color: '#3FB6C9',
    bio: 'Elle parle à la mer, et la mer lui répond en vagues.',
    base: { hp: 22, atk: 12, def: 2, mov: 3 }, growth: { hp: 2, atk: 1.3, def: 0.3 },
    skills: ['eclat', 'vague', 'geyser'],
  },
  tobias: {
    id: 'tobias', name: 'Tobias', title: 'l’Herboriste', color: '#7FA650',
    bio: 'Vieux botaniste au grand cœur, sa lanterne rallume les courages.',
    base: { hp: 28, atk: 7, def: 3, mov: 3 }, growth: { hp: 3, atk: 0.8, def: 0.6 },
    skills: ['baton', 'baume', 'lanterne'],
  },
  sacha: {
    id: 'sacha', name: 'Sacha', title: 'la Lame-vent', color: '#E07A5F',
    bio: 'Duelliste insaisissable, elle danse entre les golems.',
    base: { hp: 26, atk: 11, def: 3, mov: 5 }, growth: { hp: 2.5, atk: 1.2, def: 0.5 },
    skills: ['lames', 'danse', 'coupdegrace'],
  },
};

export const HERO_ORDER: HeroId[] = ['brune', 'isko', 'maelle', 'tobias', 'sacha'];

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  rouillard: { id: 'rouillard', name: 'Rouillard', base: { hp: 20, atk: 7, def: 3, mov: 3 }, skills: ['poing'], xp: 20 },
  arbaletrier: { id: 'arbaletrier', name: 'Arbalétrier de cuivre', base: { hp: 14, atk: 7, def: 1, mov: 3 }, skills: ['carreau'], xp: 22 },
  chaudron: { id: 'chaudron', name: 'Chaudron', base: { hp: 18, atk: 8, def: 2, mov: 2 }, skills: ['braise'], xp: 25 },
  sentinelle: { id: 'sentinelle', name: 'Sentinelle', base: { hp: 32, atk: 9, def: 7, mov: 2 }, skills: ['poing'], xp: 30 },
  essaim: { id: 'essaim', name: 'Essaim', base: { hp: 9, atk: 6, def: 0, mov: 5 }, skills: ['morsure'], flying: true, xp: 10 },
  colosse: { id: 'colosse', name: 'Colosse de Rouille', base: { hp: 90, atk: 12, def: 6, mov: 2 }, skills: ['poing', 'ecrasement', 'appel'], boss: true, xp: 120 },
  noyau: { id: 'noyau', name: 'Noyau de braise', base: { hp: 24, atk: 0, def: 2, mov: 0 }, skills: [], isObject: true, xp: 25 },
  phare: { id: 'phare', name: 'Phare', base: { hp: 40, atk: 0, def: 3, mov: 0 }, skills: [], isObject: true, xp: 0 },
};
