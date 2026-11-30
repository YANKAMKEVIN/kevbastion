import { describe, expect, it } from 'vitest';
import { PauseGate } from '../src/battle/pause';

const settled = async (p: Promise<void>): Promise<boolean> => {
  let done = false;
  void p.then(() => (done = true));
  await new Promise((r) => setTimeout(r, 0));
  return done;
};

describe('pause de l’enchaînement des actions', () => {
  it('hors pause, on passe tout de suite', async () => {
    const g = new PauseGate();
    expect(g.paused).toBe(false);
    expect(await settled(g.wait())).toBe(true);
  });
  it('en pause, on attend la reprise ; tous ceux qui attendaient repartent', async () => {
    const g = new PauseGate();
    g.set(true);
    expect(g.paused).toBe(true);
    const a = g.wait();
    const b = g.wait();
    expect(await settled(a)).toBe(false);
    g.set(false);
    expect(g.paused).toBe(false);
    expect(await settled(a)).toBe(true);
    expect(await settled(b)).toBe(true);
  });
  it('mettre deux fois en pause ne crée pas une seconde attente orpheline', async () => {
    const g = new PauseGate();
    g.set(true);
    const a = g.wait();
    g.set(true);
    g.set(false);
    expect(await settled(a)).toBe(true);
    g.set(false);
    expect(await settled(g.wait())).toBe(true);
  });
});
