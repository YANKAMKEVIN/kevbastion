import { DIRS, hasLineOfSight, inBounds, manhattan, samePos, tileAt } from './grid';
import type { GridMap, Pos, StatusKind, Unit } from './types';

export type SkillKind = 'physique' | 'magie' | 'soin' | 'soutien' | 'appel';
export type SkillShape = 'single' | 'plus' | 'carre' | 'ligne' | 'anneau' | 'soi';
export type SkillTargets = 'ennemi' | 'allie' | 'case' | 'soi';

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  kind: SkillKind;
  range: readonly [number, number];
  shape: SkillShape;
  /** Rayon de la zone pour plus/carre/anneau, longueur pour ligne. */
  size: number;
  power: number;
  cooldown: number;
  targets: SkillTargets;
  los: boolean;
  push?: number;
  status?: { kind: StatusKind; turns: number };
  selfStatus?: { kind: StatusKind; turns: number };
  /** Multiplicateur si la cible a moins de la moitié de ses PV. */
  execute?: number;
  /** Touche aussi les alliés dans la zone (Chaudron, Colosse). */
  friendlyFire?: boolean;
  icon: string;
}

const S = (d: SkillDef): SkillDef => d;

export const SKILLS: Record<string, SkillDef> = {
  // Brune — la Bastion
  frappe: S({ id: 'frappe', name: 'Frappe', desc: 'Coup d’épée au corps à corps.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: false, icon: 'epee' }),
  bouclier: S({ id: 'bouclier', name: 'Coup de bouclier', desc: 'Repousse la cible d’une case. Si elle heurte un obstacle, elle est étourdie.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 0.8, cooldown: 2, targets: 'ennemi', los: false, push: 1, icon: 'bouclier' }),
  provocation: S({ id: 'provocation', name: 'Provocation', desc: 'Les ennemis à 3 cases ou moins doivent l’attaquer. Brune se met en garde (-40 % dégâts).', kind: 'soutien', range: [0, 0], shape: 'anneau', size: 3, power: 0, cooldown: 3, targets: 'soi', los: false, status: { kind: 'provoque', turns: 1 }, selfStatus: { kind: 'garde', turns: 2 }, icon: 'cri' }),
  // Isko — l'Éclaireur
  tir: S({ id: 'tir', name: 'Tir', desc: 'Flèche à distance (2 à 4 cases), demande une ligne de vue.', kind: 'physique', range: [2, 4], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: true, icon: 'arc' }),
  percant: S({ id: 'percant', name: 'Tir perçant', desc: 'Traverse tout sur 4 cases en ligne droite.', kind: 'physique', range: [1, 4], shape: 'ligne', size: 4, power: 0.9, cooldown: 2, targets: 'case', los: false, icon: 'fleche' }),
  volee: S({ id: 'volee', name: 'Volée', desc: 'Pluie de flèches sur une zone de 3×3, à 3 à 5 cases.', kind: 'physique', range: [3, 5], shape: 'carre', size: 1, power: 0.6, cooldown: 3, targets: 'case', los: false, icon: 'pluie' }),
  // Maëlle — l'Arcaniste des marées
  eclat: S({ id: 'eclat', name: 'Éclat d’eau', desc: 'Magie à 1 à 3 cases, ignore la moitié de l’armure.', kind: 'magie', range: [1, 3], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: true, icon: 'goutte' }),
  vague: S({ id: 'vague', name: 'Vague', desc: 'Une vague sur 3 cases en ligne qui repousse tout.', kind: 'magie', range: [1, 3], shape: 'ligne', size: 3, power: 0.8, cooldown: 2, targets: 'case', los: false, push: 1, icon: 'vague' }),
  geyser: S({ id: 'geyser', name: 'Geyser', desc: 'Jaillissement en croix à 2 à 4 cases, étourdit la cible centrale.', kind: 'magie', range: [2, 4], shape: 'plus', size: 1, power: 1.1, cooldown: 3, targets: 'case', los: false, status: { kind: 'etourdi', turns: 1 }, icon: 'geyser' }),
  // Tobias — l'Herboriste
  baton: S({ id: 'baton', name: 'Coup de bâton', desc: 'Petit coup au corps à corps.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 0.8, cooldown: 0, targets: 'ennemi', los: false, icon: 'baton' }),
  baume: S({ id: 'baume', name: 'Baume', desc: 'Soigne un allié à 0 à 3 cases et retire la brûlure.', kind: 'soin', range: [0, 3], shape: 'single', size: 0, power: 1.6, cooldown: 0, targets: 'allie', los: false, icon: 'feuille' }),
  lanterne: S({ id: 'lanterne', name: 'Lanterne', desc: 'Les alliés à 2 cases ou moins sont inspirés : +25 % de dégâts pendant 2 tours.', kind: 'soutien', range: [0, 0], shape: 'anneau', size: 2, power: 0, cooldown: 4, targets: 'soi', los: false, status: { kind: 'inspire', turns: 2 }, icon: 'lanterne' }),
  // Sacha — la Lame-vent
  lames: S({ id: 'lames', name: 'Double lame', desc: 'Deux coups rapides au corps à corps.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 1.1, cooldown: 0, targets: 'ennemi', los: false, icon: 'lames' }),
  danse: S({ id: 'danse', name: 'Danse des lames', desc: 'Frappe tous les ennemis adjacents.', kind: 'physique', range: [0, 0], shape: 'anneau', size: 1, power: 0.9, cooldown: 2, targets: 'soi', los: false, icon: 'tourbillon' }),
  coupdegrace: S({ id: 'coupdegrace', name: 'Coup de grâce', desc: 'Dégâts doublés sur une cible à moins de 50 % de ses PV.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 1.1, cooldown: 3, targets: 'ennemi', los: false, execute: 2, icon: 'dague' }),
  // Rouille
  poing: S({ id: 'poing', name: 'Poing de bronze', desc: 'Coup lourd au corps à corps.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: false, icon: 'poing' }),
  carreau: S({ id: 'carreau', name: 'Carreau', desc: 'Tir mécanique à 2 à 5 cases.', kind: 'physique', range: [2, 5], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: true, icon: 'arc' }),
  braise: S({ id: 'braise', name: 'Crachat de braise', desc: 'Lance de la braise sur une croix à 2 à 4 cases, brûle.', kind: 'magie', range: [2, 4], shape: 'plus', size: 1, power: 0.8, cooldown: 2, targets: 'case', los: false, status: { kind: 'brulure', turns: 2 }, friendlyFire: true, icon: 'flamme' }),
  morsure: S({ id: 'morsure', name: 'Morsure', desc: 'Attaque rapide.', kind: 'physique', range: [1, 1], shape: 'single', size: 0, power: 1, cooldown: 0, targets: 'ennemi', los: false, icon: 'croc' }),
  ecrasement: S({ id: 'ecrasement', name: 'Écrasement', desc: 'Frappe le sol : touche toutes les cases autour, repousse.', kind: 'physique', range: [0, 0], shape: 'anneau', size: 1, power: 1, cooldown: 2, targets: 'soi', los: false, push: 1, icon: 'marteau' }),
  appel: S({ id: 'appel', name: 'Appel de l’essaim', desc: 'Fait surgir des essaims à côté du Colosse.', kind: 'appel', range: [0, 0], shape: 'soi', size: 0, power: 0, cooldown: 3, targets: 'soi', los: false, icon: 'essaim' }),
};

export function getSkill(id: string): SkillDef {
  const s = SKILLS[id];
  if (!s) throw new Error(`Compétence inconnue : ${id}`);
  return s;
}

/** Cases ciblables par une compétence depuis une position donnée. */
export function targetTiles(map: GridMap, skill: SkillDef, from: Pos): Pos[] {
  if (skill.targets === 'soi') return [from];
  const out: Pos[] = [];
  const [min, max] = skill.range;
  for (let y = from.y - max; y <= from.y + max; y++) {
    for (let x = from.x - max; x <= from.x + max; x++) {
      const p = { x, y };
      if (!inBounds(map, p)) continue;
      const d = manhattan(from, p);
      if (d < min || d > max) continue;
      if (skill.shape === 'ligne' && x !== from.x && y !== from.y) continue;
      const t = tileAt(map, p);
      if (!t || t.terrain === 'vide') continue;
      if (skill.los && !hasLineOfSight(map, from, p)) continue;
      out.push(p);
    }
  }
  return out;
}

/** Zone d'effet d'une compétence lancée sur une case. */
export function areaOf(map: GridMap, skill: SkillDef, from: Pos, target: Pos): Pos[] {
  const cells: Pos[] = [];
  const add = (p: Pos) => {
    if (inBounds(map, p) && !cells.some((c) => samePos(c, p))) cells.push(p);
  };
  switch (skill.shape) {
    case 'single':
    case 'soi':
      add(target);
      break;
    case 'plus':
      add(target);
      for (const d of DIRS) for (let i = 1; i <= skill.size; i++) add({ x: target.x + d.x * i, y: target.y + d.y * i });
      break;
    case 'carre':
      for (let dy = -skill.size; dy <= skill.size; dy++)
        for (let dx = -skill.size; dx <= skill.size; dx++) add({ x: target.x + dx, y: target.y + dy });
      break;
    case 'anneau':
      for (let dy = -skill.size; dy <= skill.size; dy++)
        for (let dx = -skill.size; dx <= skill.size; dx++) {
          const p = { x: from.x + dx, y: from.y + dy };
          const d = manhattan(from, p);
          if (d >= 1 && d <= skill.size) add(p);
        }
      break;
    case 'ligne': {
      const dx = Math.sign(target.x - from.x);
      const dy = Math.sign(target.y - from.y);
      if (dx === 0 && dy === 0) break;
      for (let i = 1; i <= skill.size; i++) {
        const p = { x: from.x + dx * i, y: from.y + dy * i };
        const t = tileAt(map, p);
        if (!t) break;
        if (t.prop && t.prop !== 'caisse' && t.prop !== 'rocher') break;
        add(p);
      }
      break;
    }
  }
  return cells;
}

export function isReady(unit: Unit, skillId: string): boolean {
  return (unit.cooldowns[skillId] ?? 0) <= 0;
}
