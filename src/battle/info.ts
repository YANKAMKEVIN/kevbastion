import { livingUnits } from '../core/battle';
import { fromKey, key, reachable } from '../core/grid';
import { getSkill, targetTiles } from '../core/skills';
import type { BattleState, Unit } from '../core/types';

export function objectiveText(state: BattleState): string {
  const o = state.objective;
  switch (o.type) {
    case 'aneantir':
      return `Vaincre tous les ennemis (${livingUnits(state, 'rouille').filter((u) => !u.isObject).length} restants)`;
    case 'survivre':
      return `Survivre jusqu’à la fin du tour ${o.turns}`;
    case 'proteger':
      return `Protéger le phare pendant ${o.turns} tours`;
    case 'atteindre':
      return 'Atteindre la zone dorée avec un héros';
    case 'boss':
      return 'Abattre le Colosse de Rouille';
    case 'detruire':
      return `Briser les noyaux de braise (${livingUnits(state, 'rouille').filter((u) => u.isObject).length} restants)`;
  }
}

/** Cases qu'un ennemi peut frapper au prochain tour (portée de menace). */
export function threatTiles(s: BattleState, u: Unit): Set<number> {
  const out = new Set<number>();
  const reach = reachable(s.map, s.units.filter((x) => x.team === u.team), u, u.mov);
  for (const k of reach.cost.keys()) {
    const from = fromKey(k);
    for (const id of u.skills) {
      const sk = getSkill(id);
      if (sk.targets === 'soi' && sk.shape === 'soi') continue;
      for (const p of targetTiles(s.map, sk, from)) out.add(key(p));
    }
  }
  return out;
}
