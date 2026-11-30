import { canAct, livingUnits, moveRange, validTargets } from '../core/battle';
import { key, pathTo, reachable, samePos, unitAt } from '../core/grid';
import { getSkill } from '../core/skills';
import type { Action, BattleState, Pos, Unit } from '../core/types';
import { audio } from '../audio/sfx';
import type { BoardRenderer } from '../render/board';
import type { Pt } from '../render/iso';
import { initialCursor, stepCursor } from './cursor';
import { previewArea, type Mode } from './highlights';
import { keyCommand, keyForBoard, nextReady } from './keys';

/** Sélection courante du joueur pendant la phase des héros. */
export interface Selection {
  mode: Mode;
  selected: string | null;
  skill: string | null;
  pending: Pos | null;
  /** Curseur du clavier ou de la manette (null : on joue au doigt ou à la souris). */
  cursor: Pos | null;
}

/** Ce dont les entrées (doigt, souris, clavier) ont besoin du contrôleur de combat. */
export interface InputTarget {
  readonly state: BattleState;
  readonly sel: Selection;
  readonly renderer: BoardRenderer;
  readonly unit: Unit | undefined;
  tileAtScreen(p: Pt): Pos | null;
  /** Déplace la vue pour garder une case à l'écran. */
  reveal(p: Pos): void;
  invalidate(): void;
  refresh(): void;
  select(id: string | null): void;
  chooseSkill(id: string): void;
  cancelTarget(): void;
  confirm(): void;
  endTurn(): void;
  /** Ouvre le menu de pause. */
  menu(): void;
  run(actions: Action[]): Promise<void>;
}

/** Les entrées ne sont prises en compte que pendant la phase des héros, hors animation. */
function accepting(c: InputTarget): boolean {
  return c.sel.mode !== 'busy' && c.state.phase === 'heros' && !c.state.outcome;
}

/** Raccourcis clavier. */
export function handleKey(c: InputTarget, e: KeyboardEvent): void {
  if (!keyForBoard(e)) return;
  const cmd = keyCommand(e.key);
  // Échap sans rien à annuler ouvre le menu de pause, à tout moment (seul accès clavier au menu : Tab change de héros).
  if (cmd?.type === 'cancel' && (!accepting(c) || (c.sel.mode !== 'target' && !c.sel.selected))) {
    e.preventDefault();
    c.menu();
    return;
  }
  if (!accepting(c)) return;
  const u = c.unit;
  if (!cmd) return;
  switch (cmd.type) {
    case 'skill': {
      const id = u && u.team === 'heros' ? u.skills[cmd.slot] : undefined;
      if (id) c.chooseSkill(id);
      break;
    }
    case 'cancel':
      if (c.sel.mode === 'target') c.cancelTarget();
      else c.select(null);
      break;
    case 'wait':
      if (!u || !canAct(c.state, u)) break;
      e.preventDefault();
      void c.run([{ type: 'wait', unitId: u.id }]);
      break;
    case 'enter':
      e.preventDefault();
      if (c.sel.cursor) handleTile(c, c.sel.cursor);
      else if (c.sel.mode === 'target' && c.sel.pending) c.confirm();
      else c.endTurn();
      break;
    case 'end':
      c.endTurn();
      break;
    case 'cursor':
      e.preventDefault();
      moveCursor(c, cmd.dx, cmd.dy);
      break;
    case 'undo':
      if (u?.moved && !u.acted) void c.run([{ type: 'undoMove', unitId: u.id }]);
      break;
    case 'next': {
      e.preventDefault();
      const ready = livingUnits(c.state, 'heros').filter((x) => canAct(c.state, x));
      // Maj+Tab (ou la gâchette gauche de la manette) : héros précédent.
      const next = nextReady(e.shiftKey ? ready.reverse() : ready, c.sel.selected);
      if (next) c.select(next.id);
      break;
    }
  }
}

/** Flèches : le curseur apparaît (sur le héros choisi), puis avance d'une case ; la vue le suit. */
export function moveCursor(c: InputTarget, dx: number, dy: number): void {
  const cur = c.sel.cursor;
  const next = cur ? stepCursor(c.state.map, cur, dx, dy) : initialCursor(c.state, c.unit);
  c.sel.cursor = next;
  c.reveal(next);
  c.refresh();
  hoverTile(c, next);
}

/** Manette, bouton A sans curseur : le curseur apparaît d'abord (au lieu de finir le tour). */
export function ensureCursor(c: InputTarget): boolean {
  if (c.sel.cursor || !accepting(c)) return false;
  moveCursor(c, 0, 0);
  return true;
}

/** Manette, bouton X : compétence suivante du héros choisi, puis retour à la sélection. */
export function cycleSkill(c: InputTarget): void {
  const u = c.unit;
  if (!accepting(c) || !u || u.team !== 'heros' || !canAct(c.state, u)) return;
  const usable = u.skills.filter((id) => (u.cooldowns[id] ?? 0) === 0);
  const i = c.sel.mode === 'target' && c.sel.skill ? usable.indexOf(c.sel.skill) : -1;
  const next = usable[i + 1];
  if (next) c.chooseSkill(next);
  else c.cancelTarget();
}

/** Toucher ou clic sur le plateau. */
export function handleTap(c: InputTarget, p: Pt): void {
  audio.unlock();
  if (!accepting(c)) return;
  const t = c.tileAtScreen(p);
  if (!t) return c.select(null);
  handleTile(c, t);
}

/** Action sur une case (toucher, clic, ou Entrée sur la case du curseur). */
export function handleTile(c: InputTarget, t: Pos): void {
  if (!accepting(c)) return;
  const s = c.state;
  const sel = c.sel;
  const occupant = unitAt(s.units, t);
  const u = c.unit;
  if (sel.mode === 'target' && u && sel.skill) {
    if (sel.pending && samePos(sel.pending, t)) return c.confirm();
    if (validTargets(s, u, getSkill(sel.skill)).some((q) => samePos(q, t))) {
      sel.pending = t;
      audio.play('clic');
      return c.refresh();
    }
    return c.cancelTarget();
  }
  if (sel.mode === 'unit' && u && canAct(s, u)) {
    if (!u.moved && moveRange(s, u).has(key(t)) && !samePos(t, u.pos)) {
      void c.run([{ type: 'move', unitId: u.id, to: t }]);
      return;
    }
    // Toucher un ennemi à portée : attaque de base directement prévisualisée.
    if (occupant && occupant.team !== u.team) {
      const basic = u.skills[0] as string;
      if (validTargets(s, u, getSkill(basic)).some((q) => samePos(q, t))) {
        sel.skill = basic;
        sel.pending = t;
        sel.mode = 'target';
        return c.refresh();
      }
    }
  }
  c.select(occupant?.id ?? null);
}

/** Survol à la souris : chemin de déplacement et zone d'effet prévisualisés. */
export function handleHover(c: InputTarget, p: Pt | null): void {
  hoverTile(c, p ? c.tileAtScreen(p) : null);
}

/** Case survolée (souris) ou sous le curseur (clavier) : chemin et zone d'effet prévisualisés. */
export function hoverTile(c: InputTarget, t: Pos | null): void {
  const hl = c.renderer.hl;
  const sel = c.sel;
  c.invalidate();
  hl.hover = t;
  hl.path = [];
  const u = c.unit;
  if (t && u && sel.mode === 'unit' && canAct(c.state, u) && !u.moved && hl.move.has(key(t))) {
    const reach = reachable(c.state.map, c.state.units, u, u.mov + (u.statuses.some((x) => x.kind === 'hate') ? 2 : 0));
    hl.path = pathTo(reach, u.pos, t);
  }
  if (t && u && sel.mode === 'target' && sel.skill && hl.targetable.has(key(t)) && !sel.pending) {
    hl.area = new Set(previewArea(c.state, u, sel.skill, t).map(key));
  }
}
