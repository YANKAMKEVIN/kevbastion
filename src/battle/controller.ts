import { nextAiActions } from '../core/ai';
import { applyAction, canAct, getUnit, livingUnits, moveRange, validTargets } from '../core/battle';
import { key, pathTo, reachable, samePos, unitAt } from '../core/grid';
import { areaOf, getSkill, targetTiles } from '../core/skills';
import type { Action, BattleEvent, BattleState, Pos, Unit } from '../core/types';
import type { MissionDef } from '../data/missions';
import { audio } from '../audio/sfx';
import { attachPointer } from '../platform/pointer';
import { loadImage } from '../render/assets';
import { BoardRenderer, emptyHighlights } from '../render/board';
import { pickTile, type Pt } from '../render/iso';
import { Hud } from '../ui/hud';
import { animateEvents } from './animate';
import { objectiveText, threatTiles } from './info';
import { previewSkill } from './preview';

export interface BattleHost {
  speed(): number;
  cycleSpeed(): number;
  showGrid(): boolean;
  autoplay(): boolean;
  onPhaseStart(state: BattleState): void;
  onEnd(state: BattleState): void;
  onMenu(): void;
}

type Mode = 'idle' | 'unit' | 'target' | 'busy';

/** Orchestration d'un combat : entrées joueur, IA, animations, interface. */
export class BattleController {
  readonly canvas: HTMLCanvasElement;
  readonly renderer = new BoardRenderer();
  readonly hud: Hud;
  private ctx: CanvasRenderingContext2D;
  private mode: Mode = 'idle';
  private selected: string | null = null;
  private skill: string | null = null;
  private pending: Pos | null = null;
  private raf = 0;
  private last = 0;
  private detach: () => void;
  private ended = false;
  private endArmed = false;
  private resizeObs: ResizeObserver;

  constructor(private root: HTMLElement, readonly state: BattleState, readonly mission: MissionDef, private host: BattleHost) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board';
    this.canvas.setAttribute('data-testid', 'plateau');
    root.append(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.hud = new Hud(root, {
      onSkill: (id) => this.chooseSkill(id),
      onWait: () => void this.run([{ type: 'wait', unitId: this.selected ?? '' }]),
      onUndo: () => void this.run([{ type: 'undoMove', unitId: this.selected ?? '' }]),
      onEndTurn: () => this.endTurn(),
      onConfirm: () => this.confirm(),
      onCancel: () => this.cancelTarget(),
      onMenu: () => host.onMenu(),
      onSpeed: () => this.hud.setSpeed(host.cycleSpeed()),
      onPick: (id) => {
        if (this.mode !== 'busy' && this.state.phase === 'heros') this.select(id);
      },
    });
    this.hud.setSpeed(host.speed());
    this.renderer.setBattle(state, mission.biome);
    this.renderer.showGrid = host.showGrid();
    void loadImage(`fonds/${mission.biome}.webp`);
    this.detach = attachPointer(this.canvas, {
      tap: (p) => this.tap(p),
      hover: (p) => this.hover(p),
      pan: (dx, dy) => {
        this.renderer.camera.pan(dx, dy);
        this.renderer.camera.clamp(this.renderer.bounds());
      },
      zoom: (c, f) => this.renderer.camera.zoomAt(c, f),
    });
    window.addEventListener('keydown', this.onKey);
    this.resizeObs = new ResizeObserver(() => this.resize(true));
    this.resizeObs.observe(root);
    this.resize(true);
    this.refresh();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  start(): void {
    this.hud.banner(`Tour ${this.state.turn}`, this.state.phase === 'heros' ? 'Phase des héros' : 'Phase de la Rouille');
    if (this.state.phase === 'rouille' || this.host.autoplay()) void this.runAi();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.detach();
    window.removeEventListener('keydown', this.onKey);
    this.resizeObs.disconnect();
    this.hud.destroy();
    this.canvas.remove();
  }

  /** Raccourcis clavier (bureau) : 1-3 compétences, Espace attendre, Entrée fin du tour, Échap annuler, Tab héros suivant. */
  private onKey = (e: KeyboardEvent): void => {
    if (this.mode === 'busy' || this.state.phase !== 'heros' || e.target instanceof HTMLInputElement) return;
    const u = this.unit;
    if (['1', '2', '3'].includes(e.key) && u && u.team === 'heros') {
      const id = u.skills[Number(e.key) - 1];
      if (id) this.chooseSkill(id);
    } else if (e.key === 'Escape') {
      if (this.mode === 'target') this.cancelTarget();
      else this.select(null);
    } else if (e.key === ' ' && u && canAct(this.state, u)) {
      e.preventDefault();
      void this.run([{ type: 'wait', unitId: u.id }]);
    } else if (e.key === 'Enter') {
      if (this.mode === 'target' && this.pending) this.confirm();
      else this.endTurn();
    } else if (e.key.toLowerCase() === 'z' && u?.moved && !u.acted) {
      void this.run([{ type: 'undoMove', unitId: u.id }]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const ready = livingUnits(this.state, 'heros').filter((x) => canAct(this.state, x));
      const i = ready.findIndex((x) => x.id === this.selected);
      const next = ready[(i + 1) % Math.max(1, ready.length)];
      if (next) this.select(next.id);
    }
  };

  private resize(refit: boolean): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const top = 64;
    const bottom = (this.root.querySelector('.hud-bottom') as HTMLElement | null)?.offsetHeight ?? 120;
    this.renderer.camera.view = { left: 0, top, width: w, height: Math.max(120, h - top - bottom) };
    if (refit) this.fitCamera();
  }

  /** Cadrage initial ; en portrait étroit on zoome sur l'escouade pour garder des cases lisibles au doigt. */
  private fitCamera(): void {
    const cam = this.renderer.camera;
    cam.fit(this.renderer.bounds());
    if (cam.view.width / cam.view.height < 0.8) {
      cam.zoom = Math.min(cam.maxZoom, cam.zoom * 1.45);
      const heroes = livingUnits(this.state, 'heros');
      const all = heroes.length > 0 ? heroes : this.state.units;
      const pts = all.map((u) => this.renderer.worldOf(u.pos));
      const cx = pts.reduce((a, p) => a + p.x, 0) / Math.max(1, pts.length);
      const cy = pts.reduce((a, p) => a + p.y, 0) / Math.max(1, pts.length);
      cam.x = cam.x * 0.4 + cx * 0.6;
      cam.y = cam.y * 0.4 + cy * 0.6;
      cam.clamp(this.renderer.bounds());
    }
  }

  private frame(t: number): void {
    const dt = Math.min(50, this.last ? t - this.last : 16);
    this.last = t;
    this.renderer.fx.speed = this.host.speed();
    if (!document.hidden) {
      const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.renderer.draw(this.ctx, this.canvas.clientWidth, this.canvas.clientHeight, dt);
    }
    this.raf = requestAnimationFrame((n) => this.frame(n));
  }

  private tileAtScreen(p: Pt): Pos | null {
    return pickTile(this.state.map, this.renderer.camera.toWorld(p));
  }

  private get unit(): Unit | undefined {
    return this.selected ? getUnit(this.state, this.selected) : undefined;
  }

  /** Recalcule surbrillances et interface selon le mode courant. */
  refresh(): void {
    const s = this.state;
    const hl = emptyHighlights();
    if (s.objective.type === 'atteindre') hl.zone = s.objective.zone;
    const u = this.unit;
    hl.selected = u?.id ?? null;
    if (u && u.team === 'heros' && this.mode !== 'busy') {
      if (this.mode === 'unit' && canAct(s, u) && !u.moved) for (const k of moveRange(s, u).keys()) hl.move.add(k);
      if (this.mode === 'target' && this.skill) {
        const sk = getSkill(this.skill);
        for (const p of targetTiles(s.map, sk, u.pos)) hl.range.add(key(p));
        for (const p of validTargets(s, u, sk)) hl.targetable.add(key(p));
        if (this.pending) {
          const area = previewArea(s, u, this.skill, this.pending);
          for (const p of area) hl.area.add(key(p));
        }
      }
    } else if (u && u.team === 'rouille') {
      for (const k of threatTiles(s, u)) hl.range.add(k);
    }
    this.renderer.hl = hl;
    const own = !!u && u.team === 'heros' && !u.isObject;
    this.hud.showUnit(u ?? null, { own, activeSkill: this.skill, canAct: !!u && own && canAct(s, u) && this.mode !== 'busy' });
    const turnText = `Tour ${s.turn} / ${s.objective.type === 'survivre' || s.objective.type === 'proteger' ? s.objective.turns : s.turnLimit}`;
    this.hud.setTop(turnText, objectiveText(s));
    const ready = livingUnits(s, 'heros').filter((x) => canAct(s, x));
    this.hud.setRoster(
      livingUnits(s, 'heros').filter((x) => !x.isObject).map((x) => ({ id: x.id, kind: x.kind, ready: canAct(s, x), hp: x.hp, maxHp: x.maxHp })),
      this.selected,
    );
    this.hud.setEndTurn(s.phase === 'heros' && this.mode !== 'busy' && !s.outcome, ready.length === 0);
    this.hud.setBusy(this.mode === 'busy');
    if (this.mode === 'target' && this.pending && this.skill && u) this.hud.showPreview(previewSkill(s, u.id, this.skill, this.pending));
    else this.hud.showPreview(null);
  }

  private select(id: string | null): void {
    this.selected = id;
    this.skill = null;
    this.pending = null;
    const u = this.unit;
    this.mode = u && u.team === 'heros' ? 'unit' : 'idle';
    if (u) audio.play('select');
    this.refresh();
  }

  private tap(p: Pt): void {
    audio.unlock();
    if (this.mode === 'busy' || this.state.phase !== 'heros' || this.state.outcome) return;
    const t = this.tileAtScreen(p);
    if (!t) return this.select(null);
    const s = this.state;
    const occupant = unitAt(s.units, t);
    const u = this.unit;
    if (this.mode === 'target' && u && this.skill) {
      if (this.pending && samePos(this.pending, t)) return this.confirm();
      if (validTargets(s, u, getSkill(this.skill)).some((q) => samePos(q, t))) {
        this.pending = t;
        audio.play('clic');
        return this.refresh();
      }
      return this.cancelTarget();
    }
    if (this.mode === 'unit' && u && canAct(s, u)) {
      if (!u.moved && moveRange(s, u).has(key(t)) && !samePos(t, u.pos)) {
        void this.run([{ type: 'move', unitId: u.id, to: t }]);
        return;
      }
      // Toucher un ennemi à portée : attaque de base directement prévisualisée.
      if (occupant && occupant.team !== u.team) {
        const basic = u.skills[0] as string;
        if (validTargets(s, u, getSkill(basic)).some((q) => samePos(q, t))) {
          this.skill = basic;
          this.pending = t;
          this.mode = 'target';
          return this.refresh();
        }
      }
    }
    this.select(occupant && !occupant.isObject ? occupant.id : occupant?.id ?? null);
  }

  private hover(p: Pt | null): void {
    const t = p ? this.tileAtScreen(p) : null;
    const hl = this.renderer.hl;
    hl.hover = t;
    hl.path = [];
    const u = this.unit;
    if (t && u && this.mode === 'unit' && canAct(this.state, u) && !u.moved && hl.move.has(key(t))) {
      const reach = reachable(this.state.map, this.state.units, u, u.mov + (u.statuses.some((x) => x.kind === 'hate') ? 2 : 0));
      hl.path = pathTo(reach, u.pos, t);
    }
    if (t && u && this.mode === 'target' && this.skill && hl.targetable.has(key(t)) && !this.pending) {
      hl.area = new Set(previewArea(this.state, u, this.skill, t).map(key));
    }
  }

  private chooseSkill(id: string): void {
    const u = this.unit;
    if (!u || !canAct(this.state, u)) return;
    audio.play('clic');
    if (this.skill === id && this.mode === 'target') return this.cancelTarget();
    this.skill = id;
    this.mode = 'target';
    const sk = getSkill(id);
    const targets = validTargets(this.state, u, sk);
    this.pending = sk.targets === 'soi' ? u.pos : targets.length === 1 ? (targets[0] as Pos) : null;
    if (targets.length === 0) this.hud.toast('Aucune cible à portée depuis cette case.');
    else if (!this.pending) this.hud.showSkillHelp(id);
    this.refresh();
  }

  private cancelTarget(): void {
    this.skill = null;
    this.pending = null;
    this.mode = this.unit ? 'unit' : 'idle';
    this.refresh();
  }

  private confirm(): void {
    const u = this.unit;
    if (!u || !this.skill || !this.pending) return;
    void this.run([{ type: 'skill', unitId: u.id, skillId: this.skill, target: this.pending }]);
  }

  private endTurn(): void {
    if (this.mode === 'busy' || this.state.phase !== 'heros') return;
    audio.play('clic');
    const ready = livingUnits(this.state, 'heros').filter((x) => canAct(this.state, x)).length;
    if (ready > 0 && !this.endArmed) {
      // Protection contre les fins de tour accidentelles au doigt.
      this.endArmed = true;
      this.hud.toast(`${ready} héros peu${ready > 1 ? 'vent' : 't'} encore agir. Touchez à nouveau « Fin du tour » pour confirmer.`);
      window.setTimeout(() => (this.endArmed = false), 3500);
      return;
    }
    this.endArmed = false;
    this.select(null);
    void this.runAi(true);
  }

  /** Relance l'IA si le mode automatique vient d'être activé pendant la phase des héros. */
  kick(): void {
    if (this.mode !== 'busy' && this.state.phase === 'heros' && !this.state.outcome) void this.runAi();
  }

  /** Applique des actions joueur puis les anime. */
  async run(actions: Action[]): Promise<void> {
    if (this.mode === 'busy') return;
    const keepId = this.selected;
    this.mode = 'busy';
    this.refresh();
    for (const a of actions) {
      const r = applyAction(this.state, a);
      if (!r.ok) {
        audio.play('erreur');
        this.hud.toast(r.error);
        break;
      }
      await this.play(r.events);
    }
    if (this.checkEnd()) return;
    this.mode = 'idle';
    const u = keepId ? getUnit(this.state, keepId) : undefined;
    if (u && canAct(this.state, u)) this.select(u.id);
    else {
      const next = livingUnits(this.state, 'heros').find((x) => canAct(this.state, x));
      this.select(next?.id ?? null);
    }
  }

  private async play(events: BattleEvent[]): Promise<void> {
    this.renderer.hl = { ...emptyHighlights(), zone: this.renderer.hl.zone };
    await animateEvents(this.renderer, this.state, events, (e) => this.onBanner(e));
    for (const u of this.state.units) if (u.hp > 0) this.renderer.syncVisual(u);
  }

  private onBanner(e: BattleEvent): void {
    if (e.type === 'phase') {
      this.hud.banner(`Tour ${e.turn}`, e.phase === 'heros' ? 'Phase des héros' : 'Phase de la Rouille', e.phase);
      if (e.phase === 'heros') this.host.onPhaseStart(this.state);
    }
  }

  private checkEnd(): boolean {
    if (!this.state.outcome || this.ended) return this.ended;
    this.ended = true;
    this.mode = 'busy';
    this.refresh();
    audio.play(this.state.outcome === 'victoire' ? 'victoire' : 'defaite');
    this.hud.banner(this.state.outcome === 'victoire' ? 'Victoire !' : 'Défaite', this.mission.name, this.state.outcome);
    window.setTimeout(() => this.host.onEnd(this.state), 1400 / this.host.speed());
    return true;
  }

  /** Fait jouer l'IA (phase de la Rouille, ou héros en mode automatique). */
  async runAi(endHeroPhase = false): Promise<void> {
    this.mode = 'busy';
    this.refresh();
    if (endHeroPhase) await this.play(this.apply({ type: 'endPhase' }));
    let guard = 0;
    while (!this.state.outcome && guard++ < 400) {
      if (this.state.phase === 'heros' && !this.host.autoplay()) break;
      const acts = nextAiActions(this.state);
      for (const a of acts) {
        await this.play(this.apply(a));
        if (this.state.outcome) break;
      }
    }
    if (this.checkEnd()) return;
    this.mode = 'idle';
    const first = livingUnits(this.state, 'heros').find((x) => canAct(this.state, x));
    this.select(first?.id ?? null);
  }

  private apply(a: Action): BattleEvent[] {
    const r = applyAction(this.state, a);
    return r.ok ? r.events : [];
  }
}

function previewArea(s: BattleState, u: Unit, skillId: string, target: Pos): Pos[] {
  return areaOf(s.map, getSkill(skillId), u.pos, target);
}
