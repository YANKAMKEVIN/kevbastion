import { describe, expect, it } from 'vitest';
import { backdropKey } from '../src/render/backdrop';

describe('fond du plateau en cache', () => {
  const par = { x: -3.2, y: 1.4 };
  it('même taille, même biome, même parallaxe : pas de recomposition', () => {
    expect(backdropKey('foret', 800, 600, 2, par, true)).toBe(backdropKey('foret', 800, 600, 2, { x: -3.2, y: 1.4 }, true));
  });
  it('un décalage de moins d’un pixel physique ne recompose pas', () => {
    expect(backdropKey('foret', 800, 600, 2, { x: 1.0, y: 0 }, true)).toBe(backdropKey('foret', 800, 600, 2, { x: 1.2, y: 0 }, true));
  });
  it('taille, densité, biome, parallaxe ou arrivée de l’illustration recomposent', () => {
    const k = backdropKey('foret', 800, 600, 2, par, true);
    expect(backdropKey('foret', 801, 600, 2, par, true)).not.toBe(k);
    expect(backdropKey('foret', 800, 600, 1.5, par, true)).not.toBe(k);
    expect(backdropKey('cote', 800, 600, 2, par, true)).not.toBe(k);
    expect(backdropKey('foret', 800, 600, 2, { x: -4, y: 1.4 }, true)).not.toBe(k);
    expect(backdropKey('foret', 800, 600, 2, par, false)).not.toBe(k);
  });
});
