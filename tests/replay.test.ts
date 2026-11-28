import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/core/battle';
import { newCampaign, squadFor } from '../src/core/progression';
import { autoRecord, fingerprint, record, replayLog, startLog } from '../src/core/replay';
import { deserialize, serialize } from '../src/core/save';
import type { Action } from '../src/core/types';
import { MISSIONS } from '../src/data/missions';

function recorded(missionId: string) {
  const data = newCampaign();
  data.unlocked = ['brune', 'isko', 'maelle', 'tobias', 'sacha'];
  const m = MISSIONS.find((x) => x.id === missionId)!;
  const { state, log } = startLog(missionId, squadFor(data, m), data.heroes, 'normal');
  autoRecord(state, log);
  return { state, log };
}

describe('rejeu déterministe', () => {
  for (const m of MISSIONS) {
    it(`${m.id} : rejouer le journal reproduit exactement l'état final`, () => {
      const { state, log } = recorded(m.id);
      expect(state.outcome).not.toBeNull();
      expect(log.actions.length).toBeGreaterThan(5);
      expect(fingerprint(replayLog(log))).toBe(fingerprint(state));
    });
  }

  it('deux parties identiques produisent les mêmes événements', () => {
    const a = recorded('m3');
    const b = recorded('m3');
    expect(b.log.actions).toEqual(a.log.actions);
  });

  it('sauvegarder au milieu du combat puis reprendre donne le même dénouement', () => {
    const { state: ref, log } = recorded('m5');
    const half = Math.floor(log.actions.length / 2);
    const mid = replayLog(log, half);
    const data = newCampaign();
    data.battle = mid;
    const restored = deserialize(serialize(data)).data.battle;
    expect(restored).not.toBeNull();
    for (const a of log.actions.slice(half)) expect(applyAction(restored!, a).ok).toBe(true);
    expect(fingerprint(restored!)).toBe(fingerprint(ref));
  });

  it('un journal altéré est détecté (désynchronisation)', () => {
    const { log } = recorded('m1');
    const bad: Action = { type: 'move', unitId: 'brune', to: { x: -5, y: -5 } };
    log.actions.splice(0, 0, bad);
    expect(() => replayLog(log)).toThrow(/désynchronisé/);
  });

  it('les actions refusées ne sont pas consignées', () => {
    const data = newCampaign();
    const { state, log } = startLog('m1', ['brune', 'isko'], data.heroes, 'normal');
    expect(record(state, log, { type: 'wait', unitId: 'inconnu' }).ok).toBe(false);
    expect(log.actions).toHaveLength(0);
    expect(record(state, log, { type: 'wait', unitId: 'brune' }).ok).toBe(true);
    expect(log.actions).toHaveLength(1);
  });
});
