import { describe, expect, it } from 'vitest';
import { hashString, nextRandom } from '../src/core/rng';

describe('aléatoire déterministe', () => {
  it('même graine, même suite ; valeurs dans [0, 1[', () => {
    let a = 42;
    let b = 42;
    for (let i = 0; i < 200; i++) {
      const ra = nextRandom(a);
      const rb = nextRandom(b);
      expect(ra).toEqual(rb);
      expect(ra.value).toBeGreaterThanOrEqual(0);
      expect(ra.value).toBeLessThan(1);
      a = ra.state;
      b = rb.state;
    }
  });
  it('des graines différentes donnent des suites différentes', () => {
    expect(nextRandom(1).value).not.toBe(nextRandom(2).value);
  });
  it('répartition grossièrement uniforme', () => {
    const bins = [0, 0, 0, 0];
    let s = 7;
    for (let i = 0; i < 4000; i++) {
      const r = nextRandom(s);
      s = r.state;
      bins[Math.floor(r.value * 4)]! += 1;
    }
    for (const n of bins) expect(n).toBeGreaterThan(850);
  });
  it('empreinte de texte stable et sensible au moindre changement', () => {
    expect(hashString('rempart')).toBe(hashString('rempart'));
    expect(hashString('rempart')).not.toBe(hashString('Rempart'));
    expect(hashString('')).toBe(0x811c9dc5);
  });
});
