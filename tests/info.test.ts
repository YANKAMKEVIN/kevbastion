import { describe, expect, it } from 'vitest';
import { objectiveText } from '../src/battle/info';
import { arena, foe, hero, P } from './fixtures';

describe('texte de l’objectif affiché en combat', () => {
  const units = () => [hero('brune', P(1, 1)), foe('rouillard', P(4, 4)), foe('rouillard', P(5, 5)), foe('noyau', P(6, 6))];
  it('anéantir : compte les ennemis restants, sans les objets', () => {
    const s = arena(units());
    expect(objectiveText(s)).toBe('Vaincre tous les ennemis (2 restants)');
    s.units[1]!.hp = 0;
    expect(objectiveText(s)).toBe('Vaincre tous les ennemis (1 restants)');
  });
  it('détruire : compte les noyaux restants', () => {
    expect(objectiveText(arena(units(), undefined, { type: 'detruire' }))).toBe('Briser les noyaux de braise (1 restants)');
  });
  it('survivre, protéger, atteindre, boss', () => {
    expect(objectiveText(arena(units(), undefined, { type: 'survivre', turns: 6 }))).toBe('Survivre jusqu’à la fin du tour 6');
    expect(objectiveText(arena(units(), undefined, { type: 'proteger', turns: 5 }))).toBe('Protéger le phare pendant 5 tours');
    expect(objectiveText(arena(units(), undefined, { type: 'atteindre', zone: [P(7, 7)] }))).toBe('Atteindre la zone dorée avec un héros');
    expect(objectiveText(arena(units(), undefined, { type: 'boss' }))).toBe('Abattre le Colosse de Rouille');
  });
});
