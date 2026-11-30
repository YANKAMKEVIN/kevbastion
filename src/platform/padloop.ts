import { PadReader, readPad, type PadButton } from './gamepad';

/**
 * Lit les manettes branchées à chaque image et signale chaque appui. Ne tourne que lorsqu'une
 * manette est là (le navigateur l'annonce au premier bouton pressé) ; onglet caché : rien.
 */
export function attachGamepad(onPress: (b: PadButton) => void, win: Window = window): () => void {
  const reader = new PadReader();
  const held = new Set<PadButton>();
  const one = new Set<PadButton>();
  let raf = 0;
  const tick = (now: number): void => {
    raf = 0;
    const pads = win.navigator.getGamepads?.() ?? [];
    held.clear();
    let any = false;
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      any = true;
      readPad(gp, one);
      for (const b of one) held.add(b);
    }
    if (!any) return reader.reset();
    if (win.document.hidden) reader.reset();
    else reader.step(now, held, onPress);
    raf = win.requestAnimationFrame(tick);
  };
  const start = (): void => {
    if (!raf) raf = win.requestAnimationFrame(tick);
  };
  win.addEventListener('gamepadconnected', start);
  start();
  return () => {
    win.removeEventListener('gamepadconnected', start);
    if (raf) win.cancelAnimationFrame(raf);
    raf = 0;
  };
}
