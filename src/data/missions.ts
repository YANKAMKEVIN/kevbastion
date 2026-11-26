import type { MapSource } from '../core/grid';
import type { EnemyId, HeroId, Objective, Pos, Spawn, Team } from '../core/types';
import { MISSIONS_B } from './missions-b';

export type Biome = 'foret' | 'cote' | 'marais' | 'forge' | 'citadelle';

export interface DialogueLine {
  who: HeroId | 'narrateur' | 'colosse';
  text: string;
}

export interface MissionDef {
  id: string;
  index: number;
  biome: Biome;
  name: string;
  /** Résumé affiché sur la carte du monde. */
  pitch: string;
  intro: DialogueLine[];
  outro: DialogueLine[];
  map: MapSource;
  deploy: Pos[];
  enemies: { kind: EnemyId; pos: Pos; level: number; team?: Team }[];
  spawns: Spawn[];
  objective: Objective;
  /** Nombre de tours visé pour la 3e étoile. */
  parTurns: number;
  turnLimit: number;
  squadSize: number;
  unlocks?: HeroId;
  /** Position du marqueur sur la carte du monde (en % de l'image). */
  marker: { x: number; y: number };
}

const P = (x: number, y: number): Pos => ({ x, y });

export const MISSIONS_A: MissionDef[] = [
  {
    id: 'm1', index: 1, biome: 'foret', name: 'Premières braises',
    pitch: 'La Rouille a franchi la lisière. Repoussez les premiers golems.',
    intro: [
      { who: 'narrateur', text: 'Archipel de Verdaille. Les cinq phares se sont éteints, et la Rouille s’est réveillée.' },
      { who: 'brune', text: 'Isko, des golems dans la forêt dorée. On tient la clairière, on ne recule pas.' },
      { who: 'isko', text: 'Reste devant, je tire depuis la colline. La hauteur rend mes flèches plus lourdes.' },
    ],
    outro: [{ who: 'brune', text: 'Ils venaient des arches. Allons voir ce qui les réveille.' }],
    map: {
      terrain: ['hhhhffhh', 'hhfhhhhh', 'hhhhpphh', 'fhhhpphf', 'hhhhhhhh', 'hhffhhhh', 'hhhhhhfh', 'hhhhhhhh'],
      heights: ['00000111', '00000111', '00001100', '00001100', '00000000', '11000000', '11000000', '00000000'],
      props: ['T.......', '....C...', '........', '.......T', '..R.....', '........', '.T......', '........'],
    },
    deploy: [P(2, 6), P(0, 5)],
    enemies: [
      { kind: 'rouillard', pos: P(6, 1), level: 1 },
      { kind: 'rouillard', pos: P(7, 2), level: 1 },
      { kind: 'rouillard', pos: P(5, 0), level: 1 },
    ],
    spawns: [], objective: { type: 'aneantir' }, parTurns: 5, turnLimit: 15, squadSize: 2,
    marker: { x: 18, y: 48 },
  },
  {
    id: 'm2', index: 2, biome: 'foret', name: 'Les arches moussues',
    pitch: 'Des arbalétriers gardent les ruines. Maëlle rejoint la Compagnie.',
    intro: [
      { who: 'maelle', text: 'Vous êtes la Compagnie de la Lanterne ? La mer m’a dit que vous viendriez.' },
      { who: 'maelle', text: 'Ma Vague repousse les golems. Contre une colonne, ils se fendent.' },
      { who: 'brune', text: 'Bienvenue. Les arbalétriers d’abord, ils sont fragiles.' },
    ],
    outro: [{ who: 'isko', text: 'Des traces de braise vers la côte… Le village des falaises est en danger.' }],
    map: {
      terrain: ['hhhhhhhhh', 'hffhhhhph', 'hfhhpphhh', 'hhhhpphhh', 'hhhhhhhff', 'pphhhhhhf', 'hhhhffhhh', 'hhhhfhhhh', 'hhhhhhhhh'],
      heights: ['000011111', '000011111', '000000111', '000000000', '000000000', '110000000', '110000000', '000000000', '000000000'],
      props: ['.......C.', '.T.......', '.....C...', '...C.....', '.........', '.......T.', '..R......', '.........', '...C.....'],
    },
    deploy: [P(1, 6), P(0, 5), P(2, 7)],
    enemies: [
      { kind: 'rouillard', pos: P(6, 2), level: 1 },
      { kind: 'rouillard', pos: P(4, 1), level: 1 },
      { kind: 'arbaletrier', pos: P(6, 0), level: 1 },
      { kind: 'arbaletrier', pos: P(8, 1), level: 1 },
    ],
    spawns: [{ turn: 3, kind: 'rouillard', pos: P(8, 3), level: 1 }],
    objective: { type: 'aneantir' }, parTurns: 6, turnLimit: 15, squadSize: 3, unlocks: 'maelle',
    marker: { x: 26, y: 36 },
  },
  {
    id: 'm3', index: 3, biome: 'cote', name: 'Le village des falaises',
    pitch: 'Protégez le phare du village pendant 6 tours. Tobias se joint à vous.',
    intro: [
      { who: 'tobias', text: 'Ho ! Des renforts ! Ces tas de ferraille veulent abattre notre vieux phare.' },
      { who: 'tobias', text: 'Je soigne et ma lanterne donne du cœur à l’ouvrage. Tenez six tours !' },
      { who: 'brune', text: 'Formez un mur autour du phare. Personne ne passe.' },
    ],
    outro: [{ who: 'tobias', text: 'Le phare tient ! Mais le grand Phare Blanc, au bout du cap, est toujours éteint.' }],
    map: {
      terrain: ['sssshhhss', 'shhhhhhhs', 'hhhpppphh', 'hhhpppphh', 'hhhpppphh', 'hhhhhhhhh', 'eshhhhhse', 'eesshssee', 'eeesssee.'],
      heights: ['000011000', '000011000', '001111100', '001111100', '001111100', '000000000', '000000000', '000000000', '000000000'],
      props: ['.R.....X.', '.........', '..X...X..', '.........', '.........', 'T.......T', '.........', '.........', '.........'],
    },
    deploy: [P(3, 4), P(5, 4), P(4, 5), P(3, 2)],
    enemies: [
      { kind: 'phare', pos: P(4, 3), level: 1, team: 'heros' },
      { kind: 'rouillard', pos: P(2, 0), level: 2 },
      { kind: 'rouillard', pos: P(7, 1), level: 2 },
      { kind: 'arbaletrier', pos: P(4, 0), level: 1 },
    ],
    spawns: [
      { turn: 2, kind: 'rouillard', pos: P(0, 3), level: 2 },
      { turn: 3, kind: 'arbaletrier', pos: P(8, 3), level: 2 },
      { turn: 4, kind: 'rouillard', pos: P(2, 7), level: 2 },
      { turn: 5, kind: 'rouillard', pos: P(8, 5), level: 2 },
    ],
    objective: { type: 'proteger', turns: 6 }, parTurns: 6, turnLimit: 6, squadSize: 4, unlocks: 'tobias',
    marker: { x: 36, y: 74 },
  },
  {
    id: 'm4', index: 4, biome: 'cote', name: 'Le Phare Blanc',
    pitch: 'Frayez-vous un chemin jusqu’au sommet du cap pour rallumer le Phare Blanc.',
    intro: [
      { who: 'isko', text: 'Le Phare Blanc est là-haut, au bout du sentier. Il suffit qu’un de nous l’atteigne.' },
      { who: 'maelle', text: 'Inutile de tous les détruire. Il faut avancer, vite et ensemble.' },
    ],
    outro: [
      { who: 'narrateur', text: 'La lanterne du Phare Blanc se rallume. Une lumière or balaie la mer.' },
      { who: 'brune', text: 'Un phare de rallumé. Il en reste quatre. Cap sur les marais.' },
    ],
    map: {
      terrain: ['eeehhhhee', 'eehhpphhe', 'ehhhpphhe', 'ehhhhhhhe', 'ehffhhffe', 'ehhhhhhhe', 'eshhhhhse', 'esshhhsse', 'eesshssee', 'eeesssee.'],
      heights: ['000333000', '003322300', '012222210', '011111110', '011111110', '001111100', '000000000', '000000000', '000000000', '000000000'],
      props: ['....L....', '.........', '..C...C..', '.........', '.........', '...R.....', '.........', '..X...X..', '.........', '.........'],
    },
    deploy: [P(3, 8), P(4, 8), P(5, 8), P(4, 9)],
    enemies: [
      { kind: 'sentinelle', pos: P(4, 2), level: 1 },
      { kind: 'rouillard', pos: P(2, 4), level: 2 },
      { kind: 'rouillard', pos: P(6, 4), level: 2 },
      { kind: 'arbaletrier', pos: P(3, 1), level: 2 },
      { kind: 'arbaletrier', pos: P(7, 2), level: 2 },
    ],
    spawns: [
      { turn: 3, kind: 'rouillard', pos: P(4, 1), level: 2 },
      { turn: 5, kind: 'rouillard', pos: P(5, 1), level: 2 },
    ],
    objective: { type: 'atteindre', zone: [P(3, 0), P(5, 0)] }, parTurns: 6, turnLimit: 12, squadSize: 4,
    marker: { x: 52, y: 84 },
  },
];

export const MISSIONS: MissionDef[] = [...MISSIONS_A, ...MISSIONS_B];

export function getMission(id: string): MissionDef {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) throw new Error(`Mission inconnue : ${id}`);
  return m;
}
