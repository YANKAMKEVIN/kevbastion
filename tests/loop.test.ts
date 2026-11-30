import { describe, expect, it } from 'vitest';
import { computeHighlights } from '../src/battle/highlights';
import { keyCommand, keyForBoard, nextReady } from '../src/battle/keys';
import { AMBIENT_INTERVAL, canvasResolution, FrameLoop, MAX_DT, type LoopEnv } from '../src/battle/loop';
import { getUnit } from '../src/core/battle';
import { key } from '../src/core/grid';
import { P, arena, foe, hero } from './fixtures';

/** Environnement factice : images pilotées à la main, visibilité simulée. */
function fakeEnv() {
  let cb: ((t: number) => void) | null = null;
  let hidden = false;
  let vis: (() => void) | null = null;
  let t = 0;
  const env: LoopEnv = {
    requestFrame: (f) => {
      cb = f;
      return 1;
    },
    cancelFrame: () => {
      cb = null;
    },
    isHidden: () => hidden,
    onVisibility: (f) => {
      vis = f;
      return () => (vis = null);
    },
  };
  return {
    env,
    /** Avance de n images de `step` ms. */
    tick(n: number, step = 1000 / 60) {
      for (let i = 0; i < n; i++) {
        const f = cb;
        cb = null;
        t += step;
        f?.(t);
      }
    },
    setHidden(h: boolean) {
      hidden = h;
      vis?.();
    },
    get pending() {
      return cb !== null;
    },
  };
}

describe('boucle d’affichage', () => {
  it('mesure le coût du dessin (moyenne, 95e centile, pire cas) sans allouer par image', () => {
    const f = fakeEnv();
    let clock = 0;
    let i = 0;
    // Chaque dessin « coûte » 1 ms, sauf un sur dix qui coûte 9 ms.
    const loop = new FrameLoop(() => (clock += ++i % 10 === 0 ? 9 : 1), () => true, { ...f.env, now: () => clock });
    expect(loop.perf()).toEqual({ draws: 0, samples: 0, meanMs: 0, p95Ms: 0, maxMs: 0 });
    loop.start();
    f.tick(100);
    const p = loop.perf();
    expect(p.draws).toBe(100);
    expect(p.samples).toBe(100);
    expect(p.meanMs).toBeCloseTo(1.8, 5);
    expect(p.p95Ms).toBe(9);
    expect(p.maxMs).toBe(9);
    loop.resetPerf();
    expect(loop.perf().samples).toBe(0);
    expect(loop.perf().draws).toBe(100);
  });
  it('les mesures portent sur les 240 derniers dessins (tampon circulaire)', () => {
    const f = fakeEnv();
    let clock = 0;
    let i = 0;
    const loop = new FrameLoop(() => (clock += ++i <= 100 ? 50 : 2), () => true, { ...f.env, now: () => clock });
    loop.start();
    f.tick(400);
    const p = loop.perf();
    expect(p.samples).toBe(240);
    expect(p.maxMs).toBe(2);
    expect(p.meanMs).toBeCloseTo(2, 5);
  });
  it('au repos, redessine à cadence réduite (≈ 30 i/s au lieu de 60)', () => {
    const f = fakeEnv();
    const loop = new FrameLoop(() => {}, () => false, f.env);
    loop.start();
    f.tick(60);
    expect(loop.draws).toBeGreaterThanOrEqual(28);
    expect(loop.draws).toBeLessThanOrEqual(32);
  });
  it('pendant une animation, redessine chaque image', () => {
    const f = fakeEnv();
    const loop = new FrameLoop(() => {}, () => true, f.env);
    loop.start();
    f.tick(60);
    expect(loop.draws).toBe(60);
  });
  it('invalidate force le redessin à l’image suivante', () => {
    const f = fakeEnv();
    const loop = new FrameLoop(() => {}, () => false, f.env, 10_000);
    loop.start();
    f.tick(1);
    const before = loop.draws;
    f.tick(5);
    expect(loop.draws).toBe(before);
    loop.invalidate();
    f.tick(1);
    expect(loop.draws).toBe(before + 1);
  });
  it('onglet caché : plus aucune image demandée, reprise sans saut de temps', () => {
    const f = fakeEnv();
    const dts: number[] = [];
    const loop = new FrameLoop((dt) => dts.push(dt), () => true, f.env);
    loop.start();
    f.tick(3);
    f.setHidden(true);
    expect(f.pending).toBe(false);
    expect(loop.active).toBe(false);
    const n = loop.draws;
    f.tick(100);
    expect(loop.draws).toBe(n);
    f.setHidden(false);
    expect(f.pending).toBe(true);
    f.tick(1, 5000);
    expect(dts[dts.length - 1]).toBeLessThanOrEqual(MAX_DT);
  });
  it('le pas de temps transmis cumule le temps depuis le dernier dessin, plafonné', () => {
    const f = fakeEnv();
    const dts: number[] = [];
    const loop = new FrameLoop((dt) => dts.push(dt), () => false, f.env);
    loop.start();
    f.tick(10);
    for (const dt of dts.slice(1)) expect(dt).toBeGreaterThanOrEqual(AMBIENT_INTERVAL - 2);
    for (const dt of dts) expect(dt).toBeLessThanOrEqual(MAX_DT);
  });
  it('stop arrête la boucle et se désabonne', () => {
    const f = fakeEnv();
    const loop = new FrameLoop(() => {}, () => true, f.env);
    loop.start();
    loop.stop();
    expect(f.pending).toBe(false);
    f.setHidden(false);
    expect(f.pending).toBe(false);
  });
});

describe('résolution du canevas', () => {
  it('plafonne le DPR à 2', () => {
    expect(canvasResolution(400, 800, 3)).toEqual({ width: 800, height: 1600, dpr: 2 });
  });
  it('DPR absent ou inférieur à 1 : 1', () => {
    expect(canvasResolution(400, 300, 0).dpr).toBe(1);
    expect(canvasResolution(400, 300, 0.5).dpr).toBe(1);
  });
  it('respecte un budget de pixels sur les grands écrans', () => {
    const r = canvasResolution(2560, 1440, 2);
    expect(r.width * r.height).toBeLessThanOrEqual(4_000_000 * 1.01);
    expect(r.dpr).toBeGreaterThanOrEqual(1);
  });
});

describe('raccourcis clavier', () => {
  it('associe les touches aux commandes', () => {
    expect(keyCommand('2')).toEqual({ type: 'skill', slot: 1 });
    expect(keyCommand('Escape')?.type).toBe('cancel');
    expect(keyCommand('Z')?.type).toBe('undo');
    expect(keyCommand('a')).toBeNull();
  });
  it('Tab fait le tour des héros prêts', () => {
    const r = [{ id: 'a' }, { id: 'b' }];
    expect(nextReady(r, 'a')?.id).toBe('b');
    expect(nextReady(r, 'b')?.id).toBe('a');
    expect(nextReady(r, null)?.id).toBe('a');
    expect(nextReady([], null)).toBeUndefined();
  });
  const ev = (key: string, tagName?: string, mods: Partial<Record<'altKey' | 'ctrlKey' | 'metaKey', boolean>> = {}) => ({
    key, target: tagName ? ({ tagName } as unknown as EventTarget) : null, altKey: false, ctrlKey: false, metaKey: false, ...mods,
  });
  it('les touches tapées hors contrôle vont au plateau', () => {
    expect(keyForBoard(ev('Enter'))).toBe(true);
    expect(keyForBoard(ev(' ', 'BODY'))).toBe(true);
    expect(keyForBoard(ev('1', 'CANVAS'))).toBe(true);
  });
  it('Entrée ou Espace sur un bouton activent le bouton seul (pas de double action)', () => {
    expect(keyForBoard(ev('Enter', 'BUTTON'))).toBe(false);
    expect(keyForBoard(ev(' ', 'BUTTON'))).toBe(false);
    // Les raccourcis qui ne sont pas des touches d'activation restent actifs depuis un bouton du HUD.
    expect(keyForBoard(ev('2', 'BUTTON'))).toBe(true);
    expect(keyForBoard(ev('Escape', 'BUTTON'))).toBe(true);
  });
  it('les champs de formulaire et les combinaisons du navigateur gardent leurs touches', () => {
    for (const tag of ['INPUT', 'SELECT', 'TEXTAREA']) expect(keyForBoard(ev('Enter', tag))).toBe(false);
    expect(keyForBoard(ev('z', undefined, { ctrlKey: true }))).toBe(false);
    expect(keyForBoard(ev('1', undefined, { altKey: true }))).toBe(false);
    expect(keyForBoard(ev('Tab', undefined, { metaKey: true }))).toBe(false);
  });
});

describe('surbrillances', () => {
  it('mode unité : cases de déplacement', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(5, 5))]);
    const hl = computeHighlights(b, { mode: 'unit', unit: getUnit(b, 'brune'), skill: null, pending: null });
    expect(hl.move.has(key(P(3, 0)))).toBe(true);
    expect(hl.selected).toBe('brune');
  });
  it('mode cible : portée, cibles et zone', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(1, 0))]);
    const hl = computeHighlights(b, { mode: 'target', unit: getUnit(b, 'brune'), skill: 'frappe', pending: P(1, 0) });
    expect(hl.targetable.has(key(P(1, 0)))).toBe(true);
    expect(hl.area.has(key(P(1, 0)))).toBe(true);
    expect(hl.move.size).toBe(0);
  });
  it('ennemi sélectionné : zone de menace ; pendant une animation : rien', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(3, 3))]);
    expect(computeHighlights(b, { mode: 'idle', unit: getUnit(b, 'rouillard-3-3'), skill: null, pending: null }).range.size).toBeGreaterThan(0);
    expect(computeHighlights(b, { mode: 'busy', unit: getUnit(b, 'brune'), skill: null, pending: null }).move.size).toBe(0);
  });
  it('objectif « atteindre » : la zone est toujours affichée', () => {
    const b = arena([hero('brune', P(0, 0)), foe('rouillard', P(3, 3))], undefined, { type: 'atteindre', zone: [P(5, 5)] });
    expect(computeHighlights(b, { mode: 'idle', unit: undefined, skill: null, pending: null }).zone).toEqual([P(5, 5)]);
  });
});
