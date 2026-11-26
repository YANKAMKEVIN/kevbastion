import { autoBattle } from '../src/core/ai';
import { createBattle } from '../src/core/battle';
import { applyBattleResult, newCampaign, squadFor, type CampaignData } from '../src/core/progression';
import { MISSIONS } from '../src/data/missions';
import type { Difficulty } from '../src/core/types';

export interface RunSummary {
  id: string;
  outcome: string | null;
  turn: number;
  stars: number;
  losses: number;
  attempts: number;
}

/** Joue toute la campagne avec l'IA aux commandes des héros (rejoue une mission perdue, comme un joueur). */
export function botCampaign(difficulty: Difficulty, maxAttempts = 3): { data: CampaignData; runs: RunSummary[] } {
  const data = newCampaign();
  data.settings.difficulty = difficulty;
  const runs: RunSummary[] = [];
  for (const m of MISSIONS) {
    let attempts = 0;
    let summary: RunSummary | null = null;
    while (attempts < maxAttempts) {
      attempts++;
      const b = createBattle(m, squadFor(data, m), data.heroes, difficulty);
      autoBattle(b);
      const report = applyBattleResult(data, b, m);
      summary = {
        id: m.id,
        outcome: b.outcome,
        turn: b.turn,
        stars: report.stars,
        losses: b.units.filter((u) => u.team === 'heros' && !u.isObject && u.hp <= 0).length,
        attempts,
      };
      // Le bot dépense ses éclats comme un joueur prudent.
      for (const h of data.unlocked)
        for (const k of ['vigueur', 'armure', 'force'] as const) {
          const rank = data.heroes[h].upgrades[k];
          if (rank < 3 && data.eclats >= 40 * (rank + 1) + 40) {
            data.eclats -= 40 * (rank + 1);
            data.heroes[h].upgrades[k] = rank + 1;
          }
        }
      if (b.outcome === 'victoire') break;
    }
    runs.push(summary as RunSummary);
    if (summary?.outcome !== 'victoire') break;
  }
  return { data, runs };
}
