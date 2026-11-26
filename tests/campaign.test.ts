import { describe, expect, it } from 'vitest';
import { botCampaign } from './helpers';

/** Garde-fou d'équilibrage : un bot glouton doit pouvoir finir toute la campagne. */
describe('parcours complet de la campagne par le bot', () => {
  it('termine les 10 missions en facile', () => {
    const r = botCampaign('facile');
    expect(r.runs).toHaveLength(10);
    expect(r.runs.every((x) => x.outcome === 'victoire')).toBe(true);
    expect(Object.values(r.data.missions).filter((m) => m.completed)).toHaveLength(10);
  });
  it('termine les 10 missions en normal (3 essais max par mission)', () => {
    const r = botCampaign('normal', 3);
    expect(r.runs.map((x) => `${x.id}:${x.outcome}`)).toEqual(r.runs.map((x) => `${x.id}:victoire`));
    expect(r.runs).toHaveLength(10);
  });
  it('le difficile reste un vrai défi (le bot glouton ne passe pas tout du premier coup)', () => {
    const r = botCampaign('difficile', 1);
    expect(r.runs.some((x) => x.outcome !== 'victoire') || r.runs.some((x) => x.losses > 0)).toBe(true);
  });
});
