/**
 * Pause de l'enchaînement des actions (IA, rejeu) : `wait()` se résout tout de suite hors pause,
 * sinon à la reprise. L'animation en cours n'est pas interrompue.
 */
export class PauseGate {
  private gate: Promise<void> | null = null;
  private release: () => void = () => undefined;

  get paused(): boolean {
    return this.gate !== null;
  }

  set(on: boolean): void {
    if (on && !this.gate) this.gate = new Promise((r) => (this.release = r));
    else if (!on && this.gate) {
      this.gate = null;
      this.release();
    }
  }

  wait(): Promise<void> {
    return this.gate ?? Promise.resolve();
  }
}
