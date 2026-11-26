/** Types fondamentaux du moteur tactique (aucune dépendance au DOM). */

export interface Pos {
  readonly x: number;
  readonly y: number;
}

export type Team = 'heros' | 'rouille';

export type TerrainKind = 'herbe' | 'pierre' | 'sable' | 'foret' | 'eau' | 'marais' | 'cuivre' | 'vide';

export type PropKind =
  | 'arbre'
  | 'pin'
  | 'rocher'
  | 'pilier'
  | 'caisse'
  | 'cristal'
  | 'brasero'
  | 'tuyau'
  | 'phare';

export interface Tile {
  terrain: TerrainKind;
  /** Hauteur en niveaux (0 à 3). */
  h: number;
  prop: PropKind | null;
}

export interface GridMap {
  width: number;
  height: number;
  tiles: Tile[];
}

export type StatusKind = 'provoque' | 'etourdi' | 'brulure' | 'garde' | 'inspire' | 'hate';

export interface Status {
  kind: StatusKind;
  /** Nombre de phases propres restantes. */
  turns: number;
  /** Pour « provoqué » : l'unité à attaquer. */
  sourceId?: string;
}

export type HeroId = 'brune' | 'isko' | 'maelle' | 'tobias' | 'sacha';
export type EnemyId =
  | 'rouillard'
  | 'arbaletrier'
  | 'chaudron'
  | 'sentinelle'
  | 'essaim'
  | 'colosse'
  | 'noyau'
  | 'phare';
export type UnitKind = HeroId | EnemyId;

export interface Unit {
  id: string;
  kind: UnitKind;
  team: Team;
  pos: Pos;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  mov: number;
  level: number;
  statuses: Status[];
  cooldowns: Record<string, number>;
  moved: boolean;
  acted: boolean;
  /** Position avant le déplacement de ce tour (pour annuler). */
  lastPos: Pos | null;
  flying: boolean;
  /** Objet immobile (phare à protéger, noyau à détruire). */
  isObject: boolean;
  boss: boolean;
  skills: string[];
  /** Expérience gagnée pendant ce combat (héros). */
  xpGained: number;
  kills: number;
}

export type Objective =
  | { type: 'aneantir' }
  | { type: 'survivre'; turns: number }
  | { type: 'atteindre'; zone: Pos[] }
  | { type: 'boss' }
  | { type: 'detruire' }
  | { type: 'proteger'; turns: number };

export type Difficulty = 'facile' | 'normal' | 'difficile';

export interface Spawn {
  turn: number;
  kind: EnemyId;
  pos: Pos;
  level: number;
}

export type Phase = 'heros' | 'rouille';
export type Outcome = 'victoire' | 'defaite';

export interface BattleState {
  missionId: string;
  map: GridMap;
  units: Unit[];
  turn: number;
  phase: Phase;
  objective: Objective;
  spawns: Spawn[];
  outcome: Outcome | null;
  rngState: number;
  difficulty: Difficulty;
  nextId: number;
  /** Au-delà de ce tour, le combat est perdu (sauf missions de survie). */
  turnLimit: number;
}

export type Action =
  | { type: 'move'; unitId: string; to: Pos }
  | { type: 'undoMove'; unitId: string }
  | { type: 'skill'; unitId: string; skillId: string; target: Pos }
  | { type: 'wait'; unitId: string }
  | { type: 'endPhase' };

export type BattleEvent =
  | { type: 'moved'; unitId: string; path: Pos[] }
  | { type: 'skill'; unitId: string; skillId: string; target: Pos; area: Pos[] }
  | { type: 'damaged'; unitId: string; amount: number; hp: number; tags: string[] }
  | { type: 'healed'; unitId: string; amount: number; hp: number }
  | { type: 'pushed'; unitId: string; from: Pos; to: Pos; collided: boolean }
  | { type: 'status'; unitId: string; status: StatusKind }
  | { type: 'killed'; unitId: string }
  | { type: 'spawned'; unitId: string }
  | { type: 'phase'; phase: Phase; turn: number }
  | { type: 'outcome'; outcome: Outcome };
