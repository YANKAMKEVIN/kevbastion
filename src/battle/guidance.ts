import { firstGestureDone, guideStep, type GuideStep } from '../core/guide';
import type { BattleState } from '../core/types';
import type { BoardRenderer } from '../render/board';
import { GuideOverlay } from '../ui/guide';
import type { Selection } from './input';

/** Guidage du premier geste pendant un combat : étape calculée par le moteur, main placée sur le plateau. */
export class Guidance {
  private overlay: GuideOverlay | null;
  private step: GuideStep = null;

  constructor(root: HTMLElement, private onDone: () => void) {
    this.overlay = new GuideOverlay(root);
  }

  get active(): boolean {
    return this.overlay !== null;
  }

  /** À chaque changement d'état ou de sélection ; le premier geste fait, la main s'en va pour de bon. */
  update(state: BattleState, sel: Selection, renderer: BoardRenderer): void {
    if (!this.overlay) return;
    if (firstGestureDone(state)) {
      this.destroy();
      this.onDone();
      return;
    }
    this.step = sel.mode === 'busy' ? null : guideStep(state, sel.selected, false, navigator.maxTouchPoints > 0);
    this.place(renderer);
  }

  /** À chaque image : la main suit la caméra (glisser, pincer). */
  place(renderer: BoardRenderer): void {
    if (!this.overlay) return;
    if (!this.step) return this.overlay.hide();
    const p = renderer.camera.toScreen(renderer.worldOf(this.step.pos));
    this.overlay.place(this.step, p.x, p.y);
  }

  destroy(): void {
    this.overlay?.destroy();
    this.overlay = null;
    this.step = null;
  }
}
