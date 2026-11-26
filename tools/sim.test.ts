import { test } from 'vitest';
import { botCampaign } from '../tests/helpers';
test('sim', () => {
  for (const d of ['facile', 'normal', 'difficile'] as const) {
    const r = botCampaign(d, 3);
    console.log(d, JSON.stringify(r.runs.map((x) => `${x.id}:${x.outcome?.[0]}${x.turn} s${x.stars} a${x.attempts} L${x.losses}`)), JSON.stringify(Object.fromEntries(Object.entries(r.data.heroes).map(([k, v]) => [k, v.level]))));
  }
}, 120000);
