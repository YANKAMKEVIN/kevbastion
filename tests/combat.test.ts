import { describe, expect, it } from 'vitest';
import { computeDamage, computeHeal } from '../src/core/combat';
import { parseMap } from '../src/core/grid';
import { getSkill } from '../src/core/skills';
import { FLAT, P, foe, hero } from './fixtures';

const FLATMAP = parseMap(FLAT);
const HILL = parseMap({ terrain: ['hhh', 'hhh'], heights: ['200', '000'] });

describe('computeDamage', () => {
  it('formule de base : attaque × puissance − défense', () => {
    const a = hero('brune', P(0, 0));
    const t = foe('rouillard', P(1, 0));
    expect(computeDamage(FLATMAP, [a, t], a, t, getSkill('frappe')).amount).toBe(a.atk - t.def);
  });
  it('la magie ignore la moitié de l’armure', () => {
    const a = hero('maelle', P(0, 0));
    const t = foe('sentinelle', P(2, 0));
    const r = computeDamage(FLATMAP, [a, t], a, t, getSkill('eclat'));
    expect(r.amount).toBe(Math.round(a.atk - t.def * 0.5));
  });
  it('la hauteur donne un bonus', () => {
    const a = hero('isko', P(0, 0));
    const t = foe('rouillard', P(2, 0));
    const r = computeDamage(HILL, [a, t], a, t, getSkill('tir'));
    expect(r.tags).toContain('Hauteur');
    const flat = computeDamage(FLATMAP, [a, t], a, t, getSkill('tir'));
    expect(r.amount).toBeGreaterThan(flat.amount);
  });
  it('tirer vers le haut est pénalisé', () => {
    const a = hero('isko', P(2, 0));
    const t = foe('rouillard', P(0, 0));
    expect(computeDamage(HILL, [a, t], a, t, getSkill('tir')).tags).toContain('En contrebas');
  });
  it('encercler augmente les dégâts au contact', () => {
    const a = hero('brune', P(1, 0));
    const ally = hero('sacha', P(1, 2));
    const t = foe('rouillard', P(1, 1));
    const alone = computeDamage(FLATMAP, [a, t], a, t, getSkill('frappe')).amount;
    const flanked = computeDamage(FLATMAP, [a, ally, t], a, t, getSkill('frappe'));
    expect(flanked.tags).toContain('Encerclé');
    expect(flanked.amount).toBeGreaterThan(alone);
  });
  it('garde et inspiration', () => {
    const a = hero('brune', P(0, 0));
    const t = foe('rouillard', P(1, 0));
    const base = computeDamage(FLATMAP, [a, t], a, t, getSkill('frappe')).amount;
    a.statuses.push({ kind: 'inspire', turns: 1 });
    expect(computeDamage(FLATMAP, [a, t], a, t, getSkill('frappe')).amount).toBeGreaterThan(base);
    a.statuses = [];
    t.statuses.push({ kind: 'garde', turns: 1 });
    expect(computeDamage(FLATMAP, [a, t], a, t, getSkill('frappe')).amount).toBeLessThan(base);
  });
  it('coup de grâce double les dégâts sous 50 % des PV', () => {
    const a = hero('sacha', P(0, 0));
    const t = foe('sentinelle', P(1, 0));
    const full = computeDamage(FLATMAP, [a, t], a, t, getSkill('coupdegrace')).amount;
    t.hp = 5;
    const low = computeDamage(FLATMAP, [a, t], a, t, getSkill('coupdegrace'));
    expect(low.tags).toContain('Coup de grâce');
    expect(low.amount).toBe(full * 2);
  });
  it('la forêt protège', () => {
    const m = parseMap({ terrain: ['hf'], heights: ['00'] });
    const a = hero('brune', P(0, 0));
    const t = foe('rouillard', P(1, 0));
    expect(computeDamage(m, [a, t], a, t, getSkill('frappe')).tags).toContain('Couvert');
  });
  it('au moins 1 dégât, même contre une armure énorme', () => {
    const a = hero('tobias', P(0, 0));
    const t = foe('sentinelle', P(1, 0));
    t.def = 99;
    expect(computeDamage(FLATMAP, [a, t], a, t, getSkill('baton')).amount).toBeGreaterThanOrEqual(1);
  });
});

describe('computeHeal', () => {
  it('ne dépasse jamais les PV max', () => {
    const c = hero('tobias', P(0, 0));
    const t = hero('brune', P(1, 0));
    t.hp = t.maxHp - 2;
    expect(computeHeal(c, t, getSkill('baume'))).toBe(2);
  });
  it('soigne selon l’attaque du soigneur', () => {
    const c = hero('tobias', P(0, 0));
    const t = hero('brune', P(1, 0));
    t.hp = 1;
    expect(computeHeal(c, t, getSkill('baume'))).toBe(Math.round(c.atk * 1.6 + 4));
  });
});
