import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/core/battle';
import { makeEnemy } from '../src/core/factory';
import { checkOutcome } from '../src/core/phases';
import { P, arena, foe, hero } from './fixtures';

describe('objectifs', () => {
  it('anéantir : victoire quand plus aucun ennemi', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0))]);
    b.units[1]!.hp = 0;
    expect(checkOutcome(b)).toEqual({ type: 'outcome', outcome: 'victoire' });
  });
  it('anéantir : pas de victoire tant que des renforts sont attendus', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0))]);
    b.spawns = [{ turn: 3, kind: 'rouillard', pos: P(5, 5), level: 1 }];
    b.units[1]!.hp = 0;
    expect(checkOutcome(b)).toBeNull();
  });
  it('défaite si tous les héros tombent', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0))]);
    b.units[0]!.hp = 0;
    expect(checkOutcome(b)?.type).toBe('outcome');
    expect(b.outcome).toBe('defaite');
  });
  it('protéger : défaite si le phare tombe, victoire après N tours', () => {
    const phare = makeEnemy('phare-0', 'phare', 1, P(3, 3), 'normal', 'heros');
    const b = arena([hero('brune', P(0, 0)), phare, foe('rouillard', P(5, 5))], undefined, { type: 'proteger', turns: 2 });
    phare.hp = 0;
    checkOutcome(b);
    expect(b.outcome).toBe('defaite');
    const b2 = arena([hero('brune', P(0, 0)), makeEnemy('phare-0', 'phare', 1, P(3, 3), 'normal', 'heros'), foe('rouillard', P(5, 5))], undefined, { type: 'proteger', turns: 2 });
    for (let i = 0; i < 4; i++) applyAction(b2, { type: 'endPhase' });
    expect(b2.outcome).toBe('victoire');
  });
  it('survivre : victoire au début du tour N+1', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))], undefined, { type: 'survivre', turns: 1 });
    applyAction(b, { type: 'endPhase' });
    expect(b.outcome).toBeNull();
    applyAction(b, { type: 'endPhase' });
    expect(b.outcome).toBe('victoire');
  });
  it('boss : victoire à la chute du boss même s’il reste des sbires', () => {
    const b = arena([hero('brune', P(0, 0)), foe('colosse', P(3, 3)), foe('essaim', P(5, 5))], undefined, { type: 'boss' });
    b.units[1]!.hp = 0;
    checkOutcome(b);
    expect(b.outcome).toBe('victoire');
  });
  it('détruire : victoire quand les noyaux sont brisés', () => {
    const b = arena([hero('brune', P(0, 0)), foe('noyau', P(3, 3)), foe('rouillard', P(5, 5))], undefined, { type: 'detruire' });
    expect(checkOutcome(b)).toBeNull();
    b.units[1]!.hp = 0;
    checkOutcome(b);
    expect(b.outcome).toBe('victoire');
  });
  it('limite de tours : défaite au-delà', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    b.turnLimit = 1;
    applyAction(b, { type: 'endPhase' });
    applyAction(b, { type: 'endPhase' });
    expect(b.outcome).toBe('defaite');
  });
});
