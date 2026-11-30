import { describe, expect, it } from 'vitest';
import { PadReader, readPad, REPEAT_DELAY, REPEAT_EVERY, STICK, type PadButton, type PadLike } from '../src/platform/gamepad';

const pad = (pressed: number[], axes: number[] = [0, 0]): PadLike => ({
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
  axes,
});

describe('manette : lecture des boutons', () => {
  it('disposition standard : A, B, X, Y, gâchettes, Select, Start et croix', () => {
    const s = readPad(pad([0, 1, 2, 3, 4, 5, 8, 9, 12, 13, 14, 15]), new Set());
    expect([...s].sort()).toEqual(['a', 'b', 'down', 'lb', 'left', 'rb', 'right', 'select', 'start', 'up', 'x', 'y']);
  });
  it('le stick gauche vaut la croix au-delà du seuil, pas en dessous', () => {
    expect([...readPad(pad([], [-STICK, 0]), new Set())]).toEqual(['left']);
    expect([...readPad(pad([], [0.9, 0.9]), new Set())].sort()).toEqual(['down', 'right']);
    expect([...readPad(pad([], [0, -0.7]), new Set())]).toEqual(['up']);
    expect(readPad(pad([], [0.3, -0.5]), new Set()).size).toBe(0);
  });
  it('manette incomplète (boutons ou axes absents) : rien d’enfoncé, aucune erreur', () => {
    expect(readPad({ buttons: [], axes: [] }, new Set()).size).toBe(0);
  });
  it('réutilise l’ensemble fourni (pas d’allocation à chaque image)', () => {
    const out = new Set<PadButton>(['x']);
    expect(readPad(pad([0]), out)).toBe(out);
    expect([...out]).toEqual(['a']);
  });
});

describe('manette : appuis', () => {
  const run = (frames: [number, PadButton[]][]) => {
    const r = new PadReader();
    const fired: string[] = [];
    for (const [t, held] of frames) r.step(t, new Set(held), (b) => fired.push(`${t}:${b}`));
    return { fired, r };
  };
  it('un bouton tenu ne compte qu’une fois ; relâché puis repressé, il recompte', () => {
    const { fired } = run([[0, ['a']], [16, ['a']], [2000, ['a']], [2016, []], [2032, ['a']]]);
    expect(fired).toEqual(['0:a', '2032:a']);
  });
  it('une direction tenue se répète après un délai, à intervalle régulier', () => {
    const frames: [number, PadButton[]][] = [];
    for (let t = 0; t <= REPEAT_DELAY + REPEAT_EVERY * 2 - 5; t += 10) frames.push([t, ['right']]);
    const { fired } = run(frames);
    expect(fired.length).toBe(3);
    expect(fired[0]).toBe('0:right');
    const t1 = Number(fired[1]?.split(':')[0]);
    expect(t1).toBeGreaterThanOrEqual(REPEAT_DELAY);
    expect(Number(fired[2]?.split(':')[0]) - t1).toBeGreaterThanOrEqual(REPEAT_EVERY);
  });
  it('deux boutons en même temps : deux appuis', () => {
    expect(run([[0, ['lb', 'up']]]).fired.sort()).toEqual(['0:lb', '0:up']);
  });
  it('reset oublie ce qui était tenu (onglet caché, manette débranchée)', () => {
    const r = new PadReader();
    const fired: string[] = [];
    r.step(0, new Set(['b']), (b) => fired.push(b));
    r.reset();
    r.step(10, new Set(['b']), (b) => fired.push(b));
    expect(fired).toEqual(['b', 'b']);
  });
});
