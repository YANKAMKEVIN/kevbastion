import { describe, expect, it } from 'vitest';
import { previewSkill } from '../src/battle/preview';
import { applyAction, cloneBattle, getUnit } from '../src/core/battle';
import { P, arena, foe, hero } from './fixtures';

describe('prévisualisation', () => {
  it('annonce exactement les dégâts infligés', () => {
    const b = arena([hero('isko', P(0, 0)), foe('rouillard', P(3, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    const lines = previewSkill(b, 'isko', 'tir', P(3, 0));
    const real = cloneBattle(b);
    applyAction(real, { type: 'skill', unitId: 'isko', skillId: 'tir', target: P(3, 0) });
    const lost = getUnit(b, 'rouillard-3-0')!.hp - getUnit(real, 'rouillard-3-0')!.hp;
    expect(lines[0]?.value).toBe(`-${lost}`);
  });
  it('ne modifie pas le combat réel', () => {
    const b = arena([hero('isko', P(0, 0)), foe('rouillard', P(3, 0))]);
    const before = JSON.stringify(b);
    previewSkill(b, 'isko', 'tir', P(3, 0));
    expect(JSON.stringify(b)).toBe(before);
  });
  it('signale un KO', () => {
    const b = arena([hero('isko', P(0, 0)), foe('rouillard', P(3, 0)), foe('rouillard', P(5, 5), 1, 'r2')]);
    getUnit(b, 'rouillard-3-0')!.hp = 1;
    expect(previewSkill(b, 'isko', 'tir', P(3, 0))[0]?.ko).toBe(true);
  });
  it('soins affichés en positif', () => {
    const b = arena([hero('tobias', P(0, 0)), hero('brune', P(1, 0)), foe('rouillard', P(5, 5))]);
    getUnit(b, 'brune')!.hp = 5;
    const l = previewSkill(b, 'tobias', 'baume', P(1, 0));
    expect(l[0]?.kind).toBe('soin');
    expect(l[0]?.value.startsWith('+')).toBe(true);
  });
});
