import { describe, expect, it } from 'vitest';
import { isStandable, parseMap, samePos, tileAt } from '../src/core/grid';
import { MISSIONS } from '../src/data/missions';
import { HERO_ORDER } from '../src/data/units';

describe('données des missions', () => {
  it('dix missions numérotées dans l’ordre, identifiants uniques', () => {
    expect(MISSIONS).toHaveLength(10);
    MISSIONS.forEach((m, i) => expect(m.index).toBe(i + 1));
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(10);
  });
  for (const m of MISSIONS) {
    describe(m.id, () => {
      const map = parseMap(m.map);
      it('carte rectangulaire et cohérente', () => {
        for (const row of m.map.terrain) expect(row.length).toBe(map.width);
        for (const row of m.map.heights) expect(row.length).toBe(map.width);
        for (const row of m.map.props ?? []) expect(row.length).toBe(map.width);
      });
      it('déploiement sur des cases libres et distinctes', () => {
        expect(m.deploy.length).toBeGreaterThanOrEqual(m.squadSize);
        m.deploy.forEach((p, i) => {
          expect(isStandable(map, p, false), `${p.x},${p.y}`).toBe(true);
          expect(m.deploy.findIndex((q) => samePos(p, q))).toBe(i);
        });
      });
      it('ennemis sur des cases valides sans chevauchement', () => {
        const all = [...m.deploy, ...m.enemies.map((e) => e.pos)];
        for (const e of m.enemies) {
          expect(isStandable(map, e.pos, true), `${e.kind} ${e.pos.x},${e.pos.y}`).toBe(true);
          expect(all.filter((p) => samePos(p, e.pos))).toHaveLength(1);
        }
      });
      it('renforts dans la carte', () => {
        for (const s of m.spawns) expect(tileAt(map, s.pos)).not.toBeNull();
      });
      it('objectif réalisable', () => {
        const o = m.objective;
        if (o.type === 'atteindre') for (const z of o.zone) expect(isStandable(map, z, false)).toBe(true);
        if (o.type === 'boss') expect(m.enemies.some((e) => e.kind === 'colosse')).toBe(true);
        if (o.type === 'detruire') expect(m.enemies.some((e) => e.kind === 'noyau')).toBe(true);
        if (o.type === 'proteger') expect(m.enemies.some((e) => e.kind === 'phare' && e.team === 'heros')).toBe(true);
        expect(m.parTurns).toBeLessThanOrEqual(m.turnLimit);
      });
      it('dialogues présents', () => {
        expect(m.intro.length).toBeGreaterThan(0);
        expect(m.outro.length).toBeGreaterThan(0);
      });
    });
  }
  it('chaque héros est débloqué une seule fois', () => {
    const unlocks = MISSIONS.flatMap((m) => (m.unlocks ? [m.unlocks] : []));
    expect(new Set(unlocks).size).toBe(unlocks.length);
    for (const h of HERO_ORDER.slice(2)) expect(unlocks).toContain(h);
  });
});
