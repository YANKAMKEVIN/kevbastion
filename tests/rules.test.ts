import { describe, expect, it } from 'vitest';
import { applyAction, getUnit, moveRange, validTargets } from '../src/core/battle';
import { computeDamage } from '../src/core/combat';
import { hasLineOfSight, key, parseMap } from '../src/core/grid';
import { getSkill } from '../src/core/skills';
import { P, arena, foe, hero } from './fixtures';

/** Règles du moteur non couvertes ailleurs : ligne de vue, hauteur, statuts, poussées, cas limites. */

const RIDGE = {
  terrain: ['hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh'],
  heights: ['000000', '003000', '000000', '000000', '000000', '000000'],
  props: ['......', '......', '..R...', '..X...', '..C...', '......'],
};

describe('ligne de vue', () => {
  const map = parseMap(RIDGE);
  it('un rocher et une caisse ne bloquent pas la vue', () => {
    expect(hasLineOfSight(map, P(0, 2), P(4, 2))).toBe(true);
    expect(hasLineOfSight(map, P(0, 3), P(4, 3))).toBe(true);
  });
  it('un pilier bloque, un relief de 3 niveaux aussi', () => {
    expect(hasLineOfSight(map, P(0, 4), P(4, 4))).toBe(false);
    expect(hasLineOfSight(map, P(0, 1), P(4, 1))).toBe(false);
  });
  it('les unités ne bloquent pas la vue', () => {
    const b = arena([hero('isko', P(0, 0)), foe('rouillard', P(1, 0)), foe('rouillard', P(3, 0), 1, 'cible')]);
    expect(validTargets(b, getUnit(b, 'isko')!, getSkill('tir'))).toContainEqual(P(3, 0));
  });
  it('le tir ne peut pas viser derrière un pilier', () => {
    const b = arena([hero('isko', P(0, 4)), foe('rouillard', P(3, 4))], RIDGE);
    expect(validTargets(b, getUnit(b, 'isko')!, getSkill('tir'))).not.toContainEqual(P(3, 4));
    const r = applyAction(b, { type: 'skill', unitId: 'isko', skillId: 'tir', target: P(3, 4) });
    expect(r.ok).toBe(false);
  });
  it('une compétence sans ligne de vue (volée) passe par-dessus le pilier', () => {
    const b = arena([hero('isko', P(0, 4)), foe('rouillard', P(3, 4))], RIDGE);
    expect(validTargets(b, getUnit(b, 'isko')!, getSkill('volee'))).toContainEqual(P(3, 4));
  });
  it('portée minimale : le tir ne vise pas une case adjacente', () => {
    const b = arena([hero('isko', P(0, 0)), foe('rouillard', P(1, 0))]);
    expect(validTargets(b, getUnit(b, 'isko')!, getSkill('tir'))).toHaveLength(0);
  });
});

describe('hauteur', () => {
  const HILL = { terrain: ['hhhh', 'hhhh'], heights: ['3210', '0000'] };
  it('le bonus de hauteur est plafonné à 2 niveaux', () => {
    const map = parseMap(HILL);
    const a2 = hero('brune', P(1, 0));
    const a3 = hero('brune', P(0, 0));
    const t = foe('rouillard', P(3, 0));
    const d2 = computeDamage(map, [a2, t], a2, t, getSkill('frappe'));
    const d3 = computeDamage(map, [a3, t], a3, t, getSkill('frappe'));
    expect(d2.tags).toContain('Hauteur');
    expect(d3.amount).toBe(d2.amount);
  });
  it('un attaquant volant ne profite pas de la hauteur', () => {
    const map = parseMap(HILL);
    const e = foe('essaim', P(0, 0));
    const t = hero('brune', P(1, 0));
    expect(computeDamage(map, [e, t], e, t, getSkill('morsure')).tags).not.toContain('Hauteur');
  });
  it('au corps à corps, attaquer vers le haut n’est pas pénalisé', () => {
    const map = parseMap(HILL);
    const a = hero('brune', P(3, 0));
    const t = foe('rouillard', P(2, 0));
    expect(computeDamage(map, [a, t], a, t, getSkill('frappe')).tags).not.toContain('En contrebas');
  });
});

describe('déplacement', () => {
  it('la hâte donne 2 cases de mouvement en plus', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const u = getUnit(b, 'brune')!;
    expect(moveRange(b, u).has(key(P(5, 0)))).toBe(false);
    u.statuses.push({ kind: 'hate', turns: 1 });
    expect(moveRange(b, u).has(key(P(5, 0)))).toBe(true);
  });
  it('après « attendre », l’unité ne peut plus bouger ni agir', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    applyAction(b, { type: 'wait', unitId: 'brune' });
    expect(applyAction(b, { type: 'move', unitId: 'brune', to: P(1, 0) }).ok).toBe(false);
  });
  it('on ne peut pas annuler un déplacement après avoir attaqué', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(2, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    applyAction(b, { type: 'move', unitId: 'brune', to: P(1, 0) });
    applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'frappe', target: P(2, 0) });
    expect(applyAction(b, { type: 'undoMove', unitId: 'brune' }).ok).toBe(false);
  });
  it('deux déplacements dans le même tour sont refusés', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    applyAction(b, { type: 'move', unitId: 'brune', to: P(1, 0) });
    expect(applyAction(b, { type: 'move', unitId: 'brune', to: P(2, 0) }).ok).toBe(false);
  });
  it('impossible de s’arrêter sur une case occupée', () => {
    const b = arena([hero('brune', P(0, 0)), hero('isko', P(1, 0)), foe('rouillard', P(5, 5))]);
    expect(applyAction(b, { type: 'move', unitId: 'brune', to: P(1, 0) }).ok).toBe(false);
  });
});

describe('poussées', () => {
  it('chute de 2 niveaux : dégâts de chute', () => {
    const map = { terrain: ['hhhh', 'hhhh'], heights: ['0220', '0000'] };
    const b = arena([hero('brune', P(1, 0)), foe('rouillard', P(2, 0)), foe('rouillard', P(3, 1), 1, 'r2')], map);
    // Le Rouillard est poussé de (2,0) h2 vers (3,0) h0.
    const r = applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(2, 0) });
    expect(r.ok).toBe(true);
    expect(getUnit(b, 'rouillard-2-0')!.pos).toEqual(P(3, 0));
    expect(r.ok && r.events.some((e) => e.type === 'damaged' && e.tags.includes('Chute'))).toBe(true);
  });
  it('pousser vers une marche de 2 niveaux : choc au lieu du déplacement', () => {
    const map = { terrain: ['hhhh', 'hhhh'], heights: ['0002', '0000'] };
    const b = arena([hero('brune', P(1, 0)), foe('rouillard', P(2, 0)), foe('rouillard', P(0, 1), 1, 'r2')], map);
    const r = applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(2, 0) });
    expect(getUnit(b, 'rouillard-2-0')!.pos).toEqual(P(2, 0));
    expect(r.ok && r.events.some((e) => e.type === 'pushed' && e.collided)).toBe(true);
  });
  it('le boss ne peut être ni poussé ni étourdi', () => {
    const b = arena([hero('maelle', P(0, 0)), foe('colosse', P(3, 0))]);
    applyAction(b, { type: 'skill', unitId: 'maelle', skillId: 'geyser', target: P(3, 0) });
    const boss = getUnit(b, 'colosse-3-0')!;
    expect(boss.statuses.some((s) => s.kind === 'etourdi')).toBe(false);
    const b2 = arena([hero('brune', P(0, 0)), foe('colosse', P(1, 0))]);
    applyAction(b2, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) });
    expect(getUnit(b2, 'colosse-1-0')!.pos).toEqual(P(1, 0));
  });
  it('les objets (noyau) ne sont ni poussés ni affectés par les statuts', () => {
    const b = arena([hero('brune', P(0, 0)), foe('noyau', P(1, 0)), foe('rouillard', P(5, 5))], undefined, { type: 'detruire' });
    applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'bouclier', target: P(1, 0) });
    const n = getUnit(b, 'noyau-1-0')!;
    expect(n.pos).toEqual(P(1, 0));
    expect(n.statuses).toHaveLength(0);
  });
});

describe('compétences de zone et statuts', () => {
  it('le crachat de braise touche aussi la Rouille (tir ami) et brûle toute la croix', () => {
    const b = arena([foe('chaudron', P(0, 0)), hero('brune', P(3, 0)), foe('rouillard', P(3, 1)), hero('isko', P(5, 5))]);
    b.phase = 'rouille';
    const r = applyAction(b, { type: 'skill', unitId: 'chaudron-0-0', skillId: 'braise', target: P(3, 0) });
    expect(r.ok).toBe(true);
    expect(getUnit(b, 'brune')!.statuses.some((s) => s.kind === 'brulure')).toBe(true);
    expect(getUnit(b, 'rouillard-3-1')!.statuses.some((s) => s.kind === 'brulure')).toBe(true);
  });
  it('le geyser n’étourdit que la case centrale', () => {
    const b = arena([hero('maelle', P(0, 0)), foe('sentinelle', P(3, 0)), foe('sentinelle', P(3, 1))]);
    applyAction(b, { type: 'skill', unitId: 'maelle', skillId: 'geyser', target: P(3, 0) });
    expect(getUnit(b, 'sentinelle-3-0')!.statuses.some((s) => s.kind === 'etourdi')).toBe(true);
    expect(getUnit(b, 'sentinelle-3-1')!.statuses.some((s) => s.kind === 'etourdi')).toBe(false);
  });
  it('la danse des lames épargne les alliés adjacents', () => {
    const b = arena([hero('sacha', P(2, 2)), hero('brune', P(2, 1)), foe('rouillard', P(3, 2)), foe('rouillard', P(1, 2))]);
    const hp = getUnit(b, 'brune')!.hp;
    applyAction(b, { type: 'skill', unitId: 'sacha', skillId: 'danse', target: P(2, 2) });
    expect(getUnit(b, 'brune')!.hp).toBe(hp);
    expect(getUnit(b, 'rouillard-3-2')!.hp).toBeLessThan(getUnit(b, 'rouillard-3-2')!.maxHp);
    expect(getUnit(b, 'rouillard-1-2')!.hp).toBeLessThan(getUnit(b, 'rouillard-1-2')!.maxHp);
  });
  it('la garde dure 2 phases propres puis disparaît', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    applyAction(b, { type: 'skill', unitId: 'brune', skillId: 'provocation', target: P(0, 0) });
    const has = () => getUnit(b, 'brune')!.statuses.some((s) => s.kind === 'garde');
    b.units[1]!.statuses.push({ kind: 'etourdi', turns: 99 });
    applyAction(b, { type: 'endPhase' }); // fin héros : 2 → 1
    expect(has()).toBe(true);
    applyAction(b, { type: 'endPhase' }); // fin Rouille : inchangé
    expect(has()).toBe(true);
    applyAction(b, { type: 'endPhase' }); // fin héros : 1 → 0
    expect(has()).toBe(false);
  });
  it('réappliquer un statut garde la durée la plus longue', () => {
    const b = arena([hero('tobias', P(0, 0)), hero('brune', P(1, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'brune')!.statuses.push({ kind: 'inspire', turns: 5 });
    applyAction(b, { type: 'skill', unitId: 'tobias', skillId: 'lanterne', target: P(0, 0) });
    expect(getUnit(b, 'brune')!.statuses.filter((s) => s.kind === 'inspire')).toEqual([{ kind: 'inspire', turns: 5 }]);
  });
  it('le soin ne vise pas un ennemi', () => {
    const b = arena([hero('tobias', P(0, 0)), foe('rouillard', P(1, 0))]);
    expect(validTargets(b, getUnit(b, 'tobias')!, getSkill('baume'))).not.toContainEqual(P(1, 0));
  });
  it('les recharges ne descendent jamais sous zéro', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'brune')!.cooldowns.bouclier = 0;
    for (let i = 0; i < 4; i++) applyAction(b, { type: 'endPhase' });
    expect(getUnit(b, 'brune')!.cooldowns.bouclier).toBe(0);
  });
});
