import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/core/battle';
import { newCampaign, squadFor } from '../src/core/progression';
import { autoRecord, fingerprint, record, replayFrom, replayLog, startLog } from '../src/core/replay';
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

  it('« Revoir le combat » depuis une reprise : instantané + actions suivantes = même fin', () => {
    const { state: ref, log } = recorded('m7');
    const third = Math.floor(log.actions.length / 3);
    const snapshot = replayLog(log, third);
    const before = fingerprint(snapshot);
    const rest = log.actions.slice(third);
    expect(fingerprint(replayFrom(snapshot, rest))).toBe(fingerprint(ref));
    // L'instantané n'est pas modifié : on peut revoir le combat plusieurs fois.
    expect(fingerprint(snapshot)).toBe(before);
    expect(fingerprint(replayFrom(snapshot, rest))).toBe(fingerprint(ref));
  });

  it('replayFrom s’arrête où on le demande et signale une action impossible', () => {
    const { log } = recorded('m2');
    const start = replayLog(log, 0);
    expect(fingerprint(replayFrom(start, log.actions, 4))).toBe(fingerprint(replayLog(log, 4)));
    const bad: Action[] = [{ type: 'move', unitId: 'inconnu', to: { x: 0, y: 0 } }];
    expect(() => replayFrom(start, bad)).toThrow(/désynchronisé à l'action 0/);
  });
});
