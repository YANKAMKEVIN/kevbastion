import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULE } from '../src/render/palette';
import { contrast, deltaE, hex, simulate, type Deficiency, type Rgb } from './support/vision';

const CSS = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const NUIT = hex('#141A2E');
const PANEL = hex('#2A2242'); // haut du panneau (rgba(42,34,66,.94) sur la nuit, arrondi au plus clair)
const HERBE = hex('#A2A84A'); // herbe de la forêt dorée, la case la plus claire de la mission 1

/** Couleur CSS (hex ou rgba) composée sur un fond opaque. */
function solid(c: string, bg: Rgb = HERBE): Rgb {
  if (c.startsWith('#')) return hex(c);
  const [r, g, b, a = 1] = (c.match(/[\d.]+/g) ?? []).map(Number) as number[];
  return [r, g, b].map((v, i) => Math.round((v as number) * a + (bg[i] as number) * (1 - a))) as Rgb;
}

/** Règle CSS d'un sélecteur (texte brut). */
function rule(sel: string): string {
  const i = CSS.indexOf(`${sel} {`);
  if (i < 0) throw new Error(`Règle introuvable : ${sel}`);
  return CSS.slice(i, CSS.indexOf('}', i));
}
const hexes = (s: string): Rgb[] => (s.match(/#[0-9A-Fa-f]{6}\b/g) ?? []).map(hex);
const token = (name: string): Rgb => hex(new RegExp(`--${name}: (#[0-9A-Fa-f]{6})`).exec(CSS)?.[1] ?? '');

const CVD: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : couleurs qui portent une règle', () => {
  const pairs: [string, Rgb, Rgb][] = [
    ['anneau héros / Rouille', solid(RULE.ringHero), solid(RULE.ringFoe)],
    ['déplacement / cible (trait)', solid(RULE.moveStroke), solid(RULE.targetStroke)],
    ['déplacement / menace (fond)', solid(RULE.moveFill), solid(RULE.rangeFill)],
    ['déplacement / menace (trait)', solid(RULE.moveStroke), solid(RULE.rangeStroke)],
    ['cible / zone d’effet', solid(RULE.targetStroke), solid(RULE.areaStroke)],
    ['vie héros / Rouille', solid(RULE.hpHero), solid(RULE.hpFoe)],
    ['vie héros en danger / Rouille', solid(RULE.hpLow), solid(RULE.hpFoe)],
  ];
  for (const [name, a, b] of pairs) {
    it(`${name} : ΔE ≥ 10 en vision normale et pour les trois daltonismes`, () => {
      expect(deltaE(a, b)).toBeGreaterThanOrEqual(10);
      for (const d of CVD) expect(deltaE(simulate(a, d), simulate(b, d)), d).toBeGreaterThanOrEqual(10);
    });
  }

  it('l’anneau de la Rouille a aussi une forme à lui (tirets) et les étoiles à gagner sont en creux', async () => {
    const units = readFileSync(new URL('../src/render/units.ts', import.meta.url), 'utf8');
    expect(units).toMatch(/setLineDash\(\(u\.team === 'heros' \? NO_DASH : FOE_DASH\)/);
    const { stars } = await import('../src/ui/dom');
    expect(stars(1)).toContain('★');
    expect(stars(1)).toContain('☆');
  });
});

describe('palette : texte lisible (4,5:1 au moins)', () => {
  it('bouton principal : texte brun sur chaque teinte du dégradé or', () => {
    const r = rule('.btn.primary');
    const [ink, ...stops] = [hex(/color: (#[0-9A-Fa-f]{6})/.exec(r)?.[1] ?? ''), ...hexes(r.slice(r.indexOf('linear-gradient')))];
    expect(stops.length).toBeGreaterThanOrEqual(3);
    for (const s of stops.slice(0, 3)) expect(contrast(ink, s)).toBeGreaterThanOrEqual(4.5);
  });

  it('« Fin du tour » : texte clair sur tout le dégradé garance', () => {
    const r = rule('.btn-end');
    const ink = hex(/color: (#[0-9A-Fa-f]{6})/.exec(r)?.[1] ?? '');
    for (const s of [token('garance'), hex('#8E2F22')]) expect(contrast(ink, s)).toBeGreaterThanOrEqual(4.5);
  });

  it('texte ivoire et or sur la nuit et les panneaux', () => {
    for (const bg of [NUIT, PANEL]) {
      expect(contrast(token('ivoire'), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('or2'), bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('étoile à gagner (ivoire à 72 %) lisible sur le panneau du bilan', () => {
    const op = Number(/\.star \{ color: rgba\(244, 232, 207, ([\d.]+)\)/.exec(CSS)?.[1]);
    expect(op).toBeGreaterThan(0);
    const c = token('ivoire').map((v, i) => v * op + (PANEL[i] as number) * (1 - op)) as Rgb;
    expect(contrast(c, PANEL)).toBeGreaterThanOrEqual(4.5);
  });

  it('consigne de la main fantôme : ivoire sur verre sombre, même au-dessus de l’herbe claire', () => {
    const r = rule('.guide-text');
    const a = Number(/rgba\(12, 14, 28, ([\d.]+)\)/.exec(r)?.[1]);
    const glass = [12, 14, 28].map((v, i) => v * a + (HERBE[i] as number) * (1 - a)) as Rgb;
    expect(contrast(token('ivoire'), glass)).toBeGreaterThanOrEqual(4.5);
  });
});
