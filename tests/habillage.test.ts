import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMES, ecu, type Blason } from '../src/ui/habillage/ecu';
import { rustFramePaths } from '../src/ui/habillage/rouille';
import { BIOMES } from '../src/render/assets';
import { CSS, rule } from './support/styles';

describe('écus héraldiques', () => {
  const blasons = Object.keys(ARMES) as Blason[];

  it('un écu par île, plus celui de la Compagnie, tous différents', () => {
    expect(blasons.sort()).toEqual(['compagnie', ...BIOMES].sort());
    const drawings = blasons.map((b) => ecu(b));
    expect(new Set(drawings).size).toBe(drawings.length);
    expect(new Set(blasons.map((b) => ARMES[b].nom)).size).toBe(blasons.length);
  });

  it('décoratif par défaut, annoncé comme une image quand on lui donne un nom', () => {
    expect(ecu('foret')).toContain('aria-hidden="true"');
    expect(ecu('foret', 40, 'Forêt dorée')).toContain('role="img" aria-label="Forêt dorée"');
    expect(ecu('cote', 64)).toMatch(/width="64" height="74"/);
  });
});

describe('cadre rongé par la Rouille', () => {
  it('le même à chaque lancement (captures de référence stables), différent debout et couché', () => {
    expect(rustFramePaths(7, 6, 3)).toEqual(rustFramePaths(7, 6, 3));
    expect(rustFramePaths(7, 6, 3).layers[0]).not.toBe(rustFramePaths(11, 3, 6).layers[0]);
  });

  it('le trou reste au milieu : la Rouille ne mord jamais plus de 2,3 fois son épaisseur', () => {
    const tx = 6.5, ty = 3.4;
    const { layers, specks } = rustFramePaths(7, tx, ty);
    expect(layers).toHaveLength(3);
    const hole = (layers[0] ?? '').split('ZM')[1] ?? '';
    const pts = hole.replace('Z', '').split('L').map((p) => p.split(' ').map(Number) as [number, number]);
    expect(pts.length).toBeGreaterThan(200);
    for (const [x, y] of pts) {
      const bord = Math.min(x, 100 - x, y, 100 - y);
      expect(bord).toBeGreaterThanOrEqual(0);
      expect(bord).toBeLessThanOrEqual(Math.max(tx, ty) * 2.3);
    }
    expect(specks.length).toBeGreaterThan(20);
  });
});

describe('habillage : matière, lettrage, mouvement', () => {
  it('police de titre Grenze Gotisch embarquée (woff2 latin et latin étendu) avec sa licence OFL', () => {
    const faces = [...CSS.matchAll(/@font-face \{[^}]+\}/g)].map((m) => m[0]);
    expect(faces).toHaveLength(2);
    for (const f of faces) {
      expect(f).toContain("font-family: 'Grenze Gotisch'");
      expect(f).toMatch(/url\('\.\.\/fonts\/grenze-gotisch-latin(-ext)?-wght-normal\.woff2'\) format\('woff2'\)/);
    }
    expect(rule(':root')).toContain("--title: 'Grenze Gotisch'");
    expect(readFileSync(new URL('../src/fonts/GrenzeGotisch-OFL.txt', import.meta.url), 'utf8')).toContain('SIL Open Font License, Version 1.1');
  });

  it('les mouvements au repos n’animent que transform et opacity', () => {
    for (const name of ['flotte', 'bat', 'ronge', 'pli', 'franges', 'flotte-ecu']) {
      const i = CSS.indexOf(`@keyframes ${name} {`);
      expect(i, name).toBeGreaterThanOrEqual(0);
      const body = CSS.slice(i, CSS.indexOf('\n', i));
      const props = [...body.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
      expect(props.length, name).toBeGreaterThan(0);
      for (const p of props) expect(['transform', 'opacity'], `${name} anime ${p}`).toContain(p);
    }
  });

  it('mouvement réduit : toutes les boucles au repos sont coupées', () => {
    const block = CSS.slice(CSS.indexOf('@media (prefers-reduced-motion: reduce)'));
    for (const sel of ['.tenture-toile::before', '.tenture-toile::after', '.btn.title-go::after', '.btn-end.pulse::after', '.rouille-bords.respire', '.marker.open:not(.done) .mk-num'])
      expect(block, sel).toContain(sel);
    expect(block).toContain('animation: none !important');
  });
});
