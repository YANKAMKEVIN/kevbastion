import { HAND_PATH, type GuideStep } from '../core/guide';
import { h } from './dom';

/**
 * Main fantôme du premier combat : voile sombre percé autour de la cible, main qui tapote, consigne courte.
 * Rien ici ne prend les touchers (`pointer-events: none`) : on touche « à travers » la main.
 * Le placement n'écrit dans le DOM que ce qui change (il est appelé à chaque image tant que la main est là).
 */
export class GuideOverlay {
  readonly el: HTMLElement;
  private hand: HTMLElement;
  private text: HTMLElement;
  private lastX = NaN;
  private lastY = NaN;
  private lastText = '';
  private lastKind = '';

  constructor(parent: HTMLElement) {
    this.hand = h('div', {
      class: 'guide-hand',
      'aria-hidden': 'true',
      html: `<svg viewBox="0 0 64 64" width="64" height="64"><path d="${HAND_PATH}"/></svg>`,
    });
    this.text = h('p', { class: 'guide-text', role: 'status' });
    this.el = h('div', { class: 'guide hidden', 'data-testid': 'guide' }, this.hand, this.text);
    parent.append(this.el);
  }

  /** Montre l'étape à un point de l'écran (null : cache la main sans la retirer). */
  place(step: GuideStep, x: number, y: number): void {
    if (!step) return this.hide();
    this.el.classList.remove('hidden');
    if (step.kind !== this.lastKind) {
      this.lastKind = step.kind;
      this.el.dataset.step = step.kind;
    }
    if (step.text !== this.lastText) {
      this.lastText = step.text;
      this.text.textContent = step.text;
    }
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (rx === this.lastX && ry === this.lastY) return;
    this.lastX = rx;
    this.lastY = ry;
    this.el.style.setProperty('--gx', `${rx}px`);
    this.el.style.setProperty('--gy', `${ry}px`);
  }

  hide(): void {
    if (!this.el.classList.contains('hidden')) this.el.classList.add('hidden');
  }

  destroy(): void {
    this.el.remove();
  }
}
