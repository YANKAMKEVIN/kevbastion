import { canAct, livingUnits } from '../core/battle';
import { corrosion } from '../core/corrosion';
import type { BattleState, Unit } from '../core/types';
import type { Hud } from '../ui/hud';
import { objectiveText } from './info';
import type { Selection } from './input';
import { previewSkill } from './preview';

/** Met le HUD à jour d'après l'état du combat et la sélection du joueur. */
export function syncHud(hud: Hud, s: BattleState, sel: Selection, u: Unit | undefined): void {
  const own = !!u && u.team === 'heros' && !u.isObject;
  const busy = sel.mode === 'busy';
  hud.showUnit(u ?? null, { own, activeSkill: sel.skill, canAct: !!u && own && canAct(s, u) && !busy });
  const turnText = `Tour ${s.turn} / ${s.objective.type === 'survivre' || s.objective.type === 'proteger' ? s.objective.turns : s.turnLimit}`;
  hud.setTop(turnText, objectiveText(s));
  hud.setRust(corrosion(s));
  const heroes = livingUnits(s, 'heros');
  const ready = heroes.filter((x) => canAct(s, x));
  hud.setRoster(
    heroes.filter((x) => !x.isObject).map((x) => ({ id: x.id, kind: x.kind, ready: canAct(s, x), hp: x.hp, maxHp: x.maxHp })),
    sel.selected,
  );
  hud.setEndTurn(s.phase === 'heros' && !busy && !s.outcome, ready.length === 0);
  hud.setBusy(busy);
  if (sel.mode === 'target' && sel.pending && sel.skill && u) hud.showPreview(previewSkill(s, u.id, sel.skill, sel.pending));
  else hud.showPreview(null);
}
