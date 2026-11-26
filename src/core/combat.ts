import { DIRS, TERRAIN_COVER, manhattan, tileAt } from './grid';
import type { SkillDef } from './skills';
import type { GridMap, Unit } from './types';

export interface DamageResult {
  amount: number;
  tags: string[];
}

export function hasStatus(u: Unit, kind: Unit['statuses'][number]['kind']): boolean {
  return u.statuses.some((s) => s.kind === kind && s.turns > 0);
}

/** Calcul déterministe des dégâts : la prévisualisation montre toujours le chiffre exact. */
export function computeDamage(
  map: GridMap,
  units: readonly Unit[],
  attacker: Unit,
  target: Unit,
  skill: SkillDef,
): DamageResult {
  const tags: string[] = [];
  const armor = skill.kind === 'magie' ? target.def * 0.5 : target.def;
  let dmg = attacker.atk * skill.power - armor;
  let mult = 1;
  const ta = tileAt(map, attacker.pos);
  const tt = tileAt(map, target.pos);
  if (ta && tt && !attacker.flying) {
    const dh = ta.h - tt.h;
    if (dh > 0) {
      mult += Math.min(dh, 2) * 0.15;
      tags.push('Hauteur');
    } else if (dh < 0 && skill.range[1] > 1) {
      mult -= 0.1;
      tags.push('En contrebas');
    }
  }
  const flankers = DIRS.filter((d) =>
    units.some(
      (u) =>
        u.hp > 0 &&
        u.id !== attacker.id &&
        u.team === attacker.team &&
        !u.isObject &&
        u.pos.x === target.pos.x + d.x &&
        u.pos.y === target.pos.y + d.y,
    ),
  ).length;
  if (flankers > 0 && manhattan(attacker.pos, target.pos) <= 1) {
    mult += Math.min(flankers, 2) * 0.15;
    tags.push('Encerclé');
  }
  if (hasStatus(attacker, 'inspire')) {
    mult += 0.25;
    tags.push('Inspiré');
  }
  if (skill.execute && target.hp * 2 < target.maxHp) {
    mult *= skill.execute;
    tags.push('Coup de grâce');
  }
  if (hasStatus(target, 'garde')) {
    mult *= 0.6;
    tags.push('Garde');
  }
  if (tt && !target.flying) {
    const cover = TERRAIN_COVER[tt.terrain];
    if (cover < 1) tags.push('Couvert');
    mult *= cover;
  }
  dmg = Math.max(1, Math.round(Math.max(dmg, attacker.atk * skill.power * 0.25) * mult));
  return { amount: dmg, tags };
}

export function computeHeal(caster: Unit, target: Unit, skill: SkillDef): number {
  const raw = Math.round(caster.atk * skill.power + 4);
  return Math.max(0, Math.min(raw, target.maxHp - target.hp));
}
