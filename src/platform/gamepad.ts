/**
 * Manette (disposition « standard » du navigateur) : lecture des boutons et du stick gauche,
 * fronts montants avec répétition pour les directions tenues. Logique pure, sans DOM.
 */
export type PadButton = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'select' | 'start' | 'up' | 'down' | 'left' | 'right';

/** Index des boutons de la disposition standard (A croix du bas, B droite, X gauche, Y haut). */
export const STANDARD: readonly (readonly [number, PadButton])[] = [
  [0, 'a'], [1, 'b'], [2, 'x'], [3, 'y'], [4, 'lb'], [5, 'rb'], [8, 'select'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'],
];
const DIRECTIONS: ReadonlySet<PadButton> = new Set(['up', 'down', 'left', 'right']);
/** Seuil du stick, délai avant répétition et intervalle de répétition d'une direction tenue (ms). */
export const STICK = 0.6;
export const REPEAT_DELAY = 380;
export const REPEAT_EVERY = 140;

export interface PadLike {
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

/** Boutons enfoncés sur une manette (le stick gauche compte comme la croix). */
export function readPad(gp: PadLike, out: Set<PadButton>): Set<PadButton> {
  out.clear();
  for (const [i, b] of STANDARD) if (gp.buttons[i]?.pressed) out.add(b);
  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  if (ax <= -STICK) out.add('left');
  if (ax >= STICK) out.add('right');
  if (ay <= -STICK) out.add('up');
  if (ay >= STICK) out.add('down');
  return out;
}

/** Transforme l'état tenu des boutons en appuis : un par front montant, puis répétés pour les directions. */
export class PadReader {
  private since = new Map<PadButton, number>();
  private last = new Map<PadButton, number>();

  step(now: number, held: ReadonlySet<PadButton>, fire: (b: PadButton) => void): void {
    for (const b of this.since.keys()) if (!held.has(b)) {
      this.since.delete(b);
      this.last.delete(b);
    }
    for (const b of held) {
      const t0 = this.since.get(b);
      if (t0 === undefined) {
        this.since.set(b, now);
        this.last.set(b, now);
        fire(b);
      } else if (DIRECTIONS.has(b) && now - t0 >= REPEAT_DELAY && now - (this.last.get(b) ?? now) >= REPEAT_EVERY) {
        this.last.set(b, now);
        fire(b);
      }
    }
  }

  /** Oublie ce qui est tenu (manette débranchée, onglet caché). */
  reset(): void {
    this.since.clear();
    this.last.clear();
  }
}
