import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CSS, rule, tokenHex } from './support/styles';
import { RULE } from '../src/render/palette';
import { contrast, deltaE, hex, simulate, type Deficiency, type Rgb } from './support/vision';

const HERBE = hex('#A2A84A'); // herbe de la forêt dorée, la case la plus claire de la mission 1

/** Couleur CSS (hex ou rgba) composée sur un fond opaque. */
function solid(c: string, bg: Rgb = HERBE): Rgb {
  if (c.startsWith('#')) return hex(c);
  const [r, g, b, a = 1] = (c.match(/[\d.]+/g) ?? []).map(Number) as number[];
  return [r, g, b].map((v, i) => Math.round((v as number) * a + (bg[i] as number) * (1 - a))) as Rgb;
}

const token = (name: string): Rgb => hex(tokenHex(name));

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
  const LIN = token('lin');
  const BRUN = token('brun');

  it('la palette de la planche est bien celle du jeu (vert tapisserie, rouille, lin, brun noir)', () => {
    expect([tokenHex('vert'), tokenHex('rouille'), tokenHex('lin'), tokenHex('brun')]).toEqual(['#4E6B5A', '#B4532A', '#E7DEC8', '#2A2620']);
  });

  it('fil brun, vert foncé et rouille foncé sur le lin et le lin teinté', () => {
    for (const bg of [LIN, token('lin2')]) for (const ink of ['brun', 'encre2', 'vert-fonce', 'rouille-fonce']) expect(contrast(token(ink), bg), ink).toBeGreaterThanOrEqual(4.5);
  });

  it('fil lin sur la laine verte, la laine rouille et le brun (oriflammes, galons, fanion « Fin du tour »)', () => {
    for (const bg of ['vert-fonce', 'vert-fil', 'rouille-fonce', 'brun']) expect(contrast(LIN, token(bg)), bg).toBeGreaterThanOrEqual(4.5);
  });

  it('oriflamme principale, de danger et fanion « Fin du tour » : étoffe foncée, fil lin', () => {
    expect(rule('.btn.primary')).toMatch(/--etoffe: var\(--vert-fonce\); --fil: var\(--lin\)/);
    expect(rule('.btn.danger')).toMatch(/--etoffe: var\(--rouille-fonce\); --fil: var\(--lin\)/);
    expect(rule('.btn-end')).toMatch(/--etoffe: var\(--rouille-fonce\); --fil: var\(--lin\)/);
    // Oriflamme discrète : lin teinté, fil brun.
    expect(rule('.btn')).toMatch(/--etoffe: var\(--lin2\); --fil: var\(--brun\)/);
    expect(contrast(BRUN, token('lin2'))).toBeGreaterThanOrEqual(4.5);
  });

  it('étoiles brodées : gagnée (rouille foncé) et à gagner (encre) lisibles sur le lin', () => {
    expect(rule('.star')).toContain('color: var(--encre2)');
    expect(rule('.star.on')).toContain('color: var(--rouille-fonce)');
    expect(contrast(token('encre2'), LIN)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('rouille-fonce'), LIN)).toBeGreaterThanOrEqual(4.5);
  });

  it('consigne de la main fantôme : fil lin sur une banderole de laine opaque, quelle que soit la case dessous', () => {
    const r = rule('.toast, .guide-text');
    const bg = hex(/background-color: (#[0-9A-Fa-f]{6})/.exec(r)?.[1] ?? '');
    expect(bg).toEqual(token('vert-fonce'));
    expect(contrast(LIN, bg)).toBeGreaterThanOrEqual(4.5);
    // Opaque : l'herbe claire ne passe pas au travers.
    expect(solid(`rgba(${bg.join(',')},1)`, HERBE)).toEqual(bg);
  });

  it('aucune trace de l’ancien habillage (or, nuit, pastilles arrondies, flou plein écran)', () => {
    expect(CSS).not.toMatch(/#F2B544|#FFD27A|#141A2E|Cinzel/i);
    expect(CSS).not.toMatch(/backdrop-filter/);
    expect(CSS).not.toMatch(/border-radius: (999|20|18|16|14|12)px/);
  });
});
