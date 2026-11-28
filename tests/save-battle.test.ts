import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/core/battle';
import { playPhase } from '../src/core/ai';
import { newCampaign } from '../src/core/progression';
import { checksumOf, deserialize, loadCampaign, memoryStore, saveCampaign, serialize, SAVE_KEY } from '../src/core/save';
import { sanitizeBattle } from '../src/core/save-battle';
import type { BattleState } from '../src/core/types';
import { missionBattle } from './fixtures';

/** Combat en cours au début du tour 2 (comme sauvegardé par le jeu). */
function midBattle(): BattleState {
  const b = missionBattle('m2');
  playPhase(b);
  playPhase(b);
  return b;
}

/** Réécrit une sauvegarde avec un combat altéré, somme de contrôle recalculée (corruption « plausible »). */
function tampered(mutate: (b: Record<string, unknown>) => void): string {
  const data = newCampaign();
  data.battle = midBattle();
  const env = JSON.parse(serialize(data)) as { data: { battle: Record<string, unknown> }; checksum: number };
  mutate(env.data.battle);
  env.checksum = checksumOf(env.data);
  return JSON.stringify(env);
}

describe('sauvegarde du combat en cours', () => {
  it('aller-retour exact d’un combat en cours', () => {
    const b = midBattle();
    const data = newCampaign();
    data.battle = b;
    expect(deserialize(serialize(data)).data.battle).toEqual(b);
  });

  it('le combat repris reste jouable', () => {
    const data = newCampaign();
    data.battle = midBattle();
    const b = deserialize(serialize(data)).data.battle!;
    expect(applyAction(b, { type: 'endPhase' }).ok).toBe(true);
  });

  it('survit à un stockage réel : sauvegarde puis rechargement', () => {
    const store = memoryStore();
    const data = newCampaign();
    data.battle = midBattle();
    saveCampaign(store, data);
    const r = loadCampaign(store);
    expect(r.status).toBe('ok');
    expect(r.data.battle?.turn).toBe(2);
  });

  const cases: Array<[string, (b: Record<string, unknown>) => void]> = [
    ['une unité sans position', (b) => delete (b.units as Record<string, unknown>[])[0]!.pos],
    ['une unité hors de la carte', (b) => ((b.units as Record<string, unknown>[])[0]!.pos = { x: 99, y: 0 })],
    ['des PV non numériques', (b) => ((b.units as Record<string, unknown>[])[0]!.hp = 'beaucoup')],
    ['une compétence inconnue', (b) => ((b.units as Record<string, unknown>[])[0]!.skills = ['laser'])],
    ['un type d’unité inconnu', (b) => ((b.units as Record<string, unknown>[])[0]!.kind = 'dragon')],
    ['une carte tronquée', (b) => (b.map as { tiles: unknown[] }).tiles.pop()],
    ['un terrain inconnu', (b) => ((b.map as { tiles: Record<string, unknown>[] }).tiles[0]!.terrain = 'lave')],
    ['un objectif inconnu', (b) => (b.objective = { type: 'danser' })],
    ['une phase invalide', (b) => (b.phase = 'pause')],
    ['des identifiants en double', (b) => ((b.units as Record<string, unknown>[])[1]!.id = (b.units as Record<string, unknown>[])[0]!.id)],
    ['une mission inconnue', (b) => (b.missionId = 'm99')],
    ['un combat déjà terminé', (b) => (b.outcome = 'victoire')],
  ];
  for (const [label, mutate] of cases) {
    it(`abandonne le combat (sans perdre la campagne) : ${label}`, () => {
      const store = memoryStore();
      store.setItem(SAVE_KEY, tampered((b) => mutate(b)));
      const r = loadCampaign(store);
      expect(r.status).toBe('ok');
      expect(r.data.battle).toBeNull();
    });
  }

  it('borne les valeurs aberrantes au lieu de tout jeter', () => {
    const raw = structuredClone(midBattle()) as unknown as { units: Record<string, unknown>[] };
    raw.units[0]!.hp = 9999;
    raw.units[0]!.statuses = [{ kind: 'etourdi', turns: 500 }, { kind: 'invisible', turns: 2 }, 'x'];
    raw.units[0]!.cooldowns = { frappe: -4, inconnu: 3 };
    const b = sanitizeBattle(raw)!;
    const u = b.units[0]!;
    expect(u.hp).toBe(u.maxHp);
    expect(u.statuses).toEqual([{ kind: 'etourdi', turns: 9 }]);
    expect(u.cooldowns).toEqual({ frappe: 0 });
  });

  it('rejette n’importe quoi sans lever d’erreur', () => {
    for (const v of [null, 0, 'combat', [], {}, { missionId: 'm1' }, { missionId: 'm1', map: { width: 2, height: 2, tiles: [] } }])
      expect(sanitizeBattle(v)).toBeNull();
  });
});
