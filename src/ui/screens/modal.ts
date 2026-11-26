import { h } from '../dom';

export function modal(root: HTMLElement, title: string, body: Node, actions: { label: string; cls?: string; testid?: string; fn: () => void }[]): () => void {
  const close = () => wrap.remove();
  const box = h(
    'div',
    { class: 'modal', role: 'dialog', 'aria-label': title },
    h('h2', {}, title),
    body,
    h(
      'div',
      { class: 'modal-btns' },
      ...actions.map((a) =>
        h('button', { class: `btn ${a.cls ?? ''}`, 'data-testid': a.testid, onclick: () => (close(), a.fn()) }, a.label),
      ),
    ),
  );
  const wrap = h('div', { class: 'modal-wrap' }, box);
  root.append(wrap);
  return close;
}

export function confirmBox(root: HTMLElement, title: string, text: string, onYes: () => void): void {
  modal(root, title, h('p', {}, text), [
    { label: 'Annuler', cls: 'ghost', fn: () => undefined },
    { label: 'Confirmer', cls: 'primary', testid: 'confirmer-modal', fn: onYes },
  ]);
}
