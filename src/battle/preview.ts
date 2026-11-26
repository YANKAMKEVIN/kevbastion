import { cloneBattle, resolveSkill } from '../core/battle';
import { getSkill } from '../core/skills';
import type { BattleState, Pos, StatusKind } from '../core/types';
import { unitName, type PreviewLine } from '../ui/hud';

const STATUS: Record<StatusKind, string> = {
  provoque: 'Provoqué', etourdi: 'Étourdi', brulure: 'Brûlure', garde: 'Garde', inspire: 'Inspiré', hate: 'Hâte',
};

/** Prévisualisation exacte : on simule la compétence sur une copie du combat. */
export function previewSkill(state: BattleState, unitId: string, skillId: string, target: Pos): PreviewLine[] {
  const copy = cloneBattle(state);
  const u = copy.units.find((x) => x.id === unitId);
  if (!u) return [];
  const events = resolveSkill(copy, u, getSkill(skillId), target);
  const byUnit = new Map<string, PreviewLine>();
  const line = (id: string): PreviewLine => {
    let l = byUnit.get(id);
    if (!l) {
      const target = copy.units.find((x) => x.id === id);
      l = { name: target ? unitName(target) : id, value: '', kind: 'statut', ko: false, tags: [] };
      byUnit.set(id, l);
    }
    return l;
  };
  const dmg = new Map<string, number>();
  for (const e of events) {
    if (e.type === 'damaged') {
      dmg.set(e.unitId, (dmg.get(e.unitId) ?? 0) + e.amount);
      const l = line(e.unitId);
      l.kind = 'degats';
      l.value = `-${dmg.get(e.unitId)}`;
      for (const t of e.tags) if (!l.tags.includes(t)) l.tags.push(t);
    } else if (e.type === 'healed') {
      const l = line(e.unitId);
      l.kind = 'soin';
      l.value = `+${e.amount}`;
    } else if (e.type === 'killed') {
      line(e.unitId).ko = true;
    } else if (e.type === 'status') {
      const l = line(e.unitId);
      if (!l.value) l.value = STATUS[e.status];
      else l.tags.push(STATUS[e.status]);
    } else if (e.type === 'pushed' && !e.collided) {
      line(e.unitId).tags.push('Repoussé');
    } else if (e.type === 'spawned') {
      const l = line(unitId);
      l.value = 'Invocation';
    }
  }
  return [...byUnit.values()];
}
