import { h } from '../dom';
import { trapFocus } from '../focus';

export interface ModalAction {
  label: string;
  cls?: string;
  testid?: string;
  fn: () => void;
}

/**
 * Fenêtre modale accessible : focus déplacé sur la première action, Tab bouclé à l'intérieur,
 * Échap déclenche la première action (toujours la plus sûre : Annuler, Fermer, Reprendre…),
 * puis focus rendu à l'élément qui avait ouvert la fenêtre.
 */
export function modal(root: HTMLElement, title: string, body: Node, actions: ModalAction[]): () => void {
  let release = (): void => undefined;
  const close = (): void => {
    release();
    wrap.remove();
  };
  const buttons = actions.map((a) =>
    h('button', { class: `btn ${a.cls ?? ''}`, 'data-testid': a.testid, onclick: () => (close(), a.fn()) }, a.label),
  );
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), body, h('div', { class: 'modal-btns' }, ...buttons));
  const wrap = h('div', { class: 'modal-wrap' }, box);
  root.append(wrap);
  release = trapFocus(wrap, buttons[0] ?? null, () => buttons[0]?.click());
  return close;
}

export function confirmBox(root: HTMLElement, title: string, text: string, onYes: () => void): void {
  modal(root, title, h('p', {}, text), [
    { label: 'Annuler', cls: 'ghost', fn: () => undefined },
    { label: 'Confirmer', cls: 'primary', testid: 'confirmer-modal', fn: onYes },
  ]);
}
