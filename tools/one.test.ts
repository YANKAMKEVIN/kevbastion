import { test } from 'vitest';
import { createBattle } from '../src/core/battle';
import { playPhase } from '../src/core/ai';
import { newCampaign } from '../src/core/progression';
import { MISSIONS } from '../src/data/missions';
test('one', () => {
  const d = newCampaign();
  const b = createBattle(MISSIONS[0]!, ['brune', 'isko'], d.heroes, 'normal');
  for (let i = 0; i < 6 && !b.outcome; i++) {
    const t = performance.now();
    const ev = playPhase(b);
    console.log(b.phase, b.turn, (performance.now() - t).toFixed(0) + 'ms', ev.length, b.units.map((u) => `${u.id}:${u.hp}@${u.pos.x},${u.pos.y}`).join(' '));
  }
});
