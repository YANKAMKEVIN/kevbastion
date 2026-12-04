import { corrosion } from '../core/corrosion';
import { nextAiActions } from '../core/ai';
import { applyAction, canAct, cloneBattle, getUnit, livingUnits, validTargets, type ActionResult } from '../core/battle';
import { getSkill } from '../core/skills';
import type { Action, BattleEvent, BattleState, Pos, Unit } from '../core/types';
import type { MissionDef } from '../data/missions';
import { audio } from '../audio/sfx';
import { attachPointer } from '../platform/pointer';
import { loadImage } from '../render/assets';
import { BoardRenderer, emptyHighlights } from '../render/board';
import { pickTile, toWorld, type Pt } from '../render/iso';
import { overlayOpen } from '../ui/focus';
import { Hud } from '../ui/hud';
import { firstGestureDone } from '../core/guide';
import { Guidance } from './guidance';
import { animateEvents } from './animate';
import { fitBoard, sizeBoard } from './framing';
import { syncHud } from './hudsync';
import { nearestTarget } from './cursor';
import { computeHighlights, type Mode } from './highlights';
import { handleHover, handleKey, handleTap, hoverTile, type InputTarget, type Selection } from './input';
import { FrameLoop } from './loop';
import { PauseGate } from './pause';

export interface BattleHost {
  speed(): number;
  cycleSpeed(): number;
  showGrid(): boolean;
  autoplay(): boolean;
  onPhaseStart(state: BattleState): void;
  onEnd(state: BattleState): void;
  onMenu(): void;
  /** Mode « Revoir le combat » : actions à rejouer, sans entrée joueur ni sauvegarde. */
  replay?: readonly Action[];
  /** Premier combat : la main fantôme guide le premier geste ; appelé une fois ce geste fait. */
  guide?: { onDone(): void };
}

/** Orchestration d'un combat : entrées joueur, IA, animations, interface, journal des actions. */
export class BattleController implements InputTarget {
  readonly canvas: HTMLCanvasElement;
  readonly renderer = new BoardRenderer();
  readonly hud: Hud;
  private ctx: CanvasRenderingContext2D;
  readonly sel: Selection = { mode: 'idle', selected: null, skill: null, pending: null, cursor: null };
  readonly loop: FrameLoop;
  /** Instantané de départ et actions acceptées depuis : de quoi revoir le combat à l'identique. */
  readonly opening: BattleState;
  readonly journal: Action[] = [];
  private detach: () => void;
  private ended = false;
  private destroyed = false;
  private endArmed = false;
  private resizeObs: ResizeObserver;
  /** Menu de pause ouvert : l'IA et le rejeu attendent avant leur action suivante. */
  private pause = new PauseGate();
  /** Main fantôme du premier geste (null : pas de guidage dans ce combat). */
  private guide: Guidance | null = null;

  constructor(private root: HTMLElement, readonly state: BattleState, readonly mission: MissionDef, private host: BattleHost) {
    this.opening = cloneBattle(state);
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board';
    this.canvas.setAttribute('data-testid', 'plateau');
    root.append(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.hud = new Hud(root, {
      onSkill: (id) => this.chooseSkill(id),
      onWait: () => void this.run([{ type: 'wait', unitId: this.sel.selected ?? '' }]),
      onUndo: () => void this.run([{ type: 'undoMove', unitId: this.sel.selected ?? '' }]),
      onEndTurn: () => this.endTurn(),
      onConfirm: () => this.confirm(),
      onCancel: () => this.cancelTarget(),
      onMenu: () => this.menu(),
      onSpeed: () => this.hud.setSpeed(host.cycleSpeed()),
      onPick: (id) => {
        if (this.sel.mode !== 'busy' && this.state.phase === 'heros' && !host.replay) this.select(id);
      },
    });
    this.hud.setSpeed(host.speed());
    this.renderer.setBattle(state, mission.biome);
    this.renderer.showGrid = host.showGrid();
    void loadImage(`fonds/${mission.biome}.webp`);
    this.detach = attachPointer(this.canvas, {
      tap: (p) => {
        // Au doigt ou à la souris, le curseur du clavier s'efface (il revient à la prochaine flèche).
        this.sel.cursor = null;
        handleTap(this, p);
      },
      hover: (p) => handleHover(this, p),
      pan: (dx, dy) => {
        this.renderer.camera.pan(dx, dy);
        this.renderer.camera.clamp(this.renderer.bounds());
        this.loop.invalidate();
      },
      zoom: (c, f) => {
        this.renderer.camera.zoomAt(c, f);
        this.loop.invalidate();
      },
    });
    window.addEventListener('keydown', this.onKey);
    this.resizeObs = new ResizeObserver(() => this.resize(true));
    this.resizeObs.observe(root);
    this.resize(true);
    this.loop = new FrameLoop((dt) => this.draw(dt), () => this.sel.mode === 'busy' || this.renderer.fx.busy);
    if (host.replay) this.hud.setReplay(0, host.replay.length);
    this.refresh();
    this.loop.start();
  }

  get mode(): Mode {
    return this.sel.mode;
  }

  start(): void {
    if (this.host.guide && !this.host.replay && !firstGestureDone(this.state)) {
      const host = this.host.guide;
      this.guide = new Guidance(this.root, () => host.onDone());
      this.guide.update(this.state, this.sel, this.renderer);
    }
    this.hud.banner(`Tour ${this.state.turn}`, this.state.phase === 'heros' ? 'Phase des héros' : 'Phase de la Rouille');
    if (this.host.replay) void this.runReplay(this.host.replay);
    else if (this.state.phase === 'rouille' || this.host.autoplay()) void this.runAi();
  }

  destroy(): void {
    this.destroyed = true;
    this.setPaused(false);
    this.loop.stop();
    this.detach();
    window.removeEventListener('keydown', this.onKey);
    this.resizeObs.disconnect();
    this.hud.destroy();
    this.guide?.destroy();
    this.canvas.remove();
  }

  private onKey = (e: KeyboardEvent): void => {
    // Une fenêtre (pause, options, dialogue, tutoriel) par-dessus le plateau garde le clavier pour elle.
    if (overlayOpen()) return;
    if (!this.host.replay) handleKey(this, e);
    else if (e.key === 'Escape') this.menu();
  };

  private resize(refit: boolean): void {
    sizeBoard(this.root, this.canvas, this.renderer);
    if (refit) fitBoard(this.renderer, this.state);
    this.loop?.invalidate();
  }

  private draw(dt: number): void {
    this.renderer.fx.speed = this.host.speed();
    const dpr = this.canvas.width / Math.max(1, this.canvas.clientWidth);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderer.draw(this.ctx, this.canvas.clientWidth, this.canvas.clientHeight, dt);
    this.guide?.place(this.renderer);
  }

  tileAtScreen(p: Pt): Pos | null {
    return pickTile(this.state.map, this.renderer.camera.toWorld(p));
  }

  invalidate(): void {
    this.loop.invalidate();
  }

  reveal(p: Pos): void {
    const cam = this.renderer.camera;
    const sp = cam.toScreen(toWorld(this.state.map, p));
    const v = cam.view;
    const m = Math.min(64, v.width / 4, v.height / 4);
    const dx = sp.x < v.left + m ? v.left + m - sp.x : sp.x > v.left + v.width - m ? v.left + v.width - m - sp.x : 0;
    const dy = sp.y < v.top + m ? v.top + m - sp.y : sp.y > v.top + v.height - m ? v.top + v.height - m - sp.y : 0;
    if (dx === 0 && dy === 0) return;
    cam.pan(dx, dy);
    cam.clamp(this.renderer.bounds());
    this.loop.invalidate();
  }

  get unit(): Unit | undefined {
    return this.sel.selected ? getUnit(this.state, this.sel.selected) : undefined;
  }

  /** Recalcule surbrillances et interface selon le mode courant. */
  refresh(): void {
    this.renderer.hl = computeHighlights(this.state, { mode: this.sel.mode, unit: this.unit, skill: this.sel.skill, pending: this.sel.pending });
    // Le curseur ne se montre que lorsque le joueur peut agir.
    if (this.sel.mode !== 'busy' && this.state.phase === 'heros' && !this.host.replay) this.renderer.hl.cursor = this.sel.cursor;
    this.loop?.invalidate();
    syncHud(this.hud, this.state, this.sel, this.unit);
    this.guide?.update(this.state, this.sel, this.renderer);
  }

  select(id: string | null): void {
    this.sel.selected = id;
    this.sel.skill = null;
    this.sel.pending = null;
    const u = this.unit;
    this.sel.mode = u && u.team === 'heros' ? 'unit' : 'idle';
    if (u) audio.play('select');
    if (u && this.sel.cursor) this.cursorTo(u.pos);
    this.refresh();
  }

  /** Pose le curseur du clavier sur une case et garde la vue dessus. */
  private cursorTo(p: Pos): void {
    this.sel.cursor = { ...p };
    this.reveal(p);
  }

  chooseSkill(id: string): void {
    const u = this.unit;
    if (!u || !canAct(this.state, u)) return;
    audio.play('clic');
    if (this.sel.skill === id && this.sel.mode === 'target') return this.cancelTarget();
    this.sel.skill = id;
    this.sel.mode = 'target';
    const sk = getSkill(id);
    const targets = validTargets(this.state, u, sk);
    this.sel.pending = sk.targets === 'soi' ? u.pos : targets.length === 1 ? (targets[0] as Pos) : null;
    if (targets.length === 0) this.hud.toast('Aucune cible à portée depuis cette case.');
    else if (!this.sel.pending) this.hud.showSkillHelp(id);
    // Au clavier, le curseur saute sur la cible retenue ou la plus proche.
    const aim = this.sel.cursor ? (this.sel.pending ?? nearestTarget(targets, this.sel.cursor)) : null;
    if (aim) this.cursorTo(aim);
    this.refresh();
    if (aim && !this.sel.pending) hoverTile(this, aim);
  }

  cancelTarget(): void {
    this.sel.skill = null;
    this.sel.pending = null;
    this.sel.mode = this.unit ? 'unit' : 'idle';
    this.refresh();
  }

  confirm(): void {
    const u = this.unit;
    if (!u || !this.sel.skill || !this.sel.pending) return;
    void this.run([{ type: 'skill', unitId: u.id, skillId: this.sel.skill, target: this.sel.pending }]);
  }

  endTurn(): void {
    if (this.sel.mode === 'busy' || this.state.phase !== 'heros' || this.host.replay) return;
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

  menu(): void {
    if (!this.ended && !this.destroyed) this.host.onMenu();
  }

  /** Met en pause (ou relance) l'enchaînement des actions de l'IA et du rejeu ; l'animation en cours se termine. */
  setPaused(on: boolean): void {
    this.pause.set(on);
  }

  get paused(): boolean {
    return this.pause.paused;
  }

  /** Relance l'IA si le mode automatique vient d'être activé pendant la phase des héros. */
  kick(): void {
    if (this.sel.mode !== 'busy' && this.state.phase === 'heros' && !this.state.outcome && !this.host.replay) void this.runAi();
  }

  /** Applique des actions joueur puis les anime. */
  async run(actions: Action[]): Promise<void> {
    if (this.sel.mode === 'busy' || this.host.replay) return;
    const keepId = this.sel.selected;
    this.sel.mode = 'busy';
    this.refresh();
    for (const a of actions) {
      const r = this.exec(a);
      if (!r.ok) {
        audio.play('erreur');
        this.hud.toast(r.error);
        break;
      }
      await this.play(r.events);
    }
    if (this.checkEnd()) return;
    this.sel.mode = 'idle';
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
      // La Rouille avance (ou recule) sur le cadre au moment où la bannière annonce la phase.
      this.hud.setRust(corrosion({ ...this.state, phase: e.phase, turn: e.turn }));
      if (e.phase === 'heros') this.host.onPhaseStart(this.state);
    }
  }

  private checkEnd(): boolean {
    if (this.destroyed) return true;
    if (!this.state.outcome || this.ended) return this.ended;
    this.ended = true;
    this.sel.mode = 'busy';
    this.refresh();
    audio.play(this.state.outcome === 'victoire' ? 'victoire' : 'defaite');
    this.hud.banner(this.state.outcome === 'victoire' ? 'Victoire !' : 'Défaite', this.mission.name, this.state.outcome);
    window.setTimeout(() => {
      if (!this.destroyed) this.host.onEnd(this.state);
    }, 1400 / this.host.speed());
    return true;
  }

  /** Fait jouer l'IA (phase de la Rouille, ou héros en mode automatique). */
  async runAi(endHeroPhase = false): Promise<void> {
    this.sel.mode = 'busy';
    this.refresh();
    if (endHeroPhase) await this.play(this.apply({ type: 'endPhase' }));
    let guard = 0;
    while (!this.state.outcome && !this.destroyed && guard++ < 400) {
      if (this.state.phase === 'heros' && !this.host.autoplay()) break;
      await this.pause.wait();
      if (this.destroyed) return;
      const acts = nextAiActions(this.state);
      for (const a of acts) {
        await this.play(this.apply(a));
        if (this.state.outcome) break;
      }
    }
    if (this.checkEnd()) return;
    this.sel.mode = 'idle';
    const first = livingUnits(this.state, 'heros').find((x) => canAct(this.state, x));
    this.select(first?.id ?? null);
  }

  /** Revoir le combat : rejoue les actions consignées avec leurs animations, sans entrée joueur. */
  private async runReplay(actions: readonly Action[]): Promise<void> {
    this.sel.mode = 'busy';
    this.refresh();
    for (let i = 0; i < actions.length && !this.destroyed; i++) {
      await this.pause.wait();
      if (this.destroyed) return;
      const r = this.exec(actions[i] as Action);
      if (!r.ok) {
        this.hud.toast(`Rejeu interrompu : ${r.error}`);
        break;
      }
      this.hud.setReplay(i + 1, actions.length);
      await this.play(r.events);
      if (this.state.outcome) break;
    }
    if (!this.checkEnd() && !this.destroyed) window.setTimeout(() => !this.destroyed && this.host.onEnd(this.state), 1400);
  }

  /** Applique une action au moteur et la consigne au journal si elle est acceptée. */
  private exec(a: Action): ActionResult {
    const r = applyAction(this.state, a);
    if (r.ok) this.journal.push(structuredClone(a));
    return r;
  }

  private apply(a: Action): BattleEvent[] {
    const r = this.exec(a);
    return r.ok ? r.events : [];
  }
}

