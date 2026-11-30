import type { PadButton } from '../platform/gamepad';
import { focusables, topOverlay } from './focus';

/** Ce que la manette attend du jeu. */
export interface PadHost {
  /** Le plateau a la main (combat ou rejeu, aucune fenêtre ouverte). */
  boardActive(): boolean;
  /** Ouvre le menu de pause. */
  menu(): void;
  /** Compétence suivante du héros choisi (puis retour à la sélection). */
  cycleSkill(): void;
  /** Fait apparaître le curseur du plateau s'il n'est pas là ; vrai si c'est ce qui s'est passé. */
  padCursor(): boolean;
  /** Comme le bouton retour d'Android, sans jamais quitter le jeu. */
  back(): void;
}

/** Sur le plateau, la manette parle comme le clavier (voir battle/keys.ts). */
const BOARD_KEYS: Partial<Record<PadButton, { key: string; shiftKey?: boolean }>> = {
  up: { key: 'ArrowUp' }, down: { key: 'ArrowDown' }, left: { key: 'ArrowLeft' }, right: { key: 'ArrowRight' },
  a: { key: 'Enter' }, b: { key: 'Escape' }, y: { key: ' ' }, select: { key: 'f' },
  lb: { key: 'Tab', shiftKey: true }, rb: { key: 'Tab' },
};

/**
 * Un appui de manette. Plateau : croix = curseur, A = agir, B = annuler, X = compétences, Y = attendre,
 * Select = fin du tour, gâchettes = héros précédent / suivant, Start = pause. Menus et fenêtres :
 * croix = élément précédent / suivant (gauche / droite règlent curseurs et listes), A = valider, B et
 * Start = retour.
 */
export function padAction(b: PadButton, host: PadHost, doc: Document = document): void {
  if (host.boardActive()) {
    if (b === 'start') return host.menu();
    if (b === 'x') return host.cycleSkill();
    if (b === 'a' && host.padCursor()) return;
    const k = BOARD_KEYS[b];
    if (k) doc.body.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true, cancelable: true }));
    return;
  }
  const scope = (topOverlay() as HTMLElement | undefined) ?? doc.body;
  const el = doc.activeElement;
  const active = el instanceof HTMLElement && el !== doc.body && scope.contains(el) ? el : null;
  switch (b) {
    case 'left':
    case 'right':
      if (active && adjust(active, b === 'right' ? 1 : -1)) return;
      return moveFocus(scope, active, b === 'right' ? 1 : -1);
    case 'up':
    case 'down':
      return moveFocus(scope, active, b === 'down' ? 1 : -1);
    case 'a':
      if (!active) return moveFocus(scope, null, 1);
      if (active instanceof HTMLButtonElement) return active.click();
      // Dialogue (le focus est sur la fenêtre) : comme Entrée, la réplique suivante.
      active.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      return;
    case 'b':
    case 'start':
      return host.back();
    default:
      return;
  }
}

/** Élément suivant ou précédent de la fenêtre (ou de l'écran), en boucle. */
export function moveFocus(scope: HTMLElement, active: HTMLElement | null, dir: 1 | -1): void {
  const list = focusables(scope);
  if (list.length === 0) return;
  const i = active ? list.indexOf(active) : -1;
  const next = i < 0 ? (dir > 0 ? list[0] : list[list.length - 1]) : list[(i + dir + list.length) % list.length];
  next?.focus();
  next?.scrollIntoView?.({ block: 'nearest' });
}

/** Gauche / droite sur un curseur de volume ou une liste de choix : change la valeur. */
export function adjust(el: HTMLElement, dir: 1 | -1): boolean {
  if (el instanceof HTMLInputElement && el.type === 'range') {
    const v = Math.max(Number(el.min || 0), Math.min(Number(el.max || 100), Number(el.value) + dir * 10));
    if (String(v) === el.value) return true;
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  if (el instanceof HTMLSelectElement) {
    const i = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + dir));
    if (i === el.selectedIndex) return true;
    el.selectedIndex = i;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  return false;
}
