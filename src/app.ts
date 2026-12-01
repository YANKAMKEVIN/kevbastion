import { audio } from './audio/sfx';
import { BattleController } from './battle/controller';
import { cloneBattle, createBattle } from './core/battle';
import { applyBattleResult, newCampaign, squadFor, type CampaignData } from './core/progression';
import { loadCampaign, saveCampaign, type KeyValueStore } from './core/save';
import type { BattleReport } from './core/progression';
import { fingerprint } from './core/replay';
import { praise, type Praise } from './core/praise';
import type { Action, BattleState } from './core/types';
import { getMission, type MissionDef } from './data/missions';
import type { AppApi } from './ui/api';
import { clear, h } from './ui/dom';
import { campScreen } from './ui/screens/camp';
import { playDialogue, tutorial } from './ui/screens/dialogue';
import { modal } from './ui/screens/modal';
import { optionsModal } from './ui/screens/options';
import { resultsScreen } from './ui/screens/results';
import { titleScreen } from './ui/screens/title';
import { worldMapScreen } from './ui/screens/worldmap';
import { overlayOpen } from './ui/focus';
import { actionRetour, type ActionRetour, type EtatRetour } from './native/retour';
import type { JeuNatif } from './native/natif';
import type { PadHost } from './ui/padnav';
import { cycleSkill, ensureCursor } from './battle/input';

export type ScreenName = 'titre' | 'carte' | 'camp' | 'combat' | 'resultats' | 'rejeu';

/** Dernier combat terminé, gardé en mémoire pour « Revoir le combat » (non sauvegardé). */
export interface LastBattle {
  mission: MissionDef;
  report: BattleReport;
  opening: BattleState;
  actions: Action[];
  /** Empreinte de l'état final, pour vérifier que le rejeu aboutit au même dénouement. */
  final: number;
}

/** Application : écrans, sauvegarde, cycle de vie des combats. */
export class App implements AppApi, JeuNatif, PadHost {
  data: CampaignData;
  selectedMission = 'm1';
  screen: ScreenName = 'titre';
  battle: BattleController | null = null;
  autoplay = false;
  /** Multiplicateur de vitesse réservé aux tests automatisés. */
  testSpeed = 0;
  loadNotice: string | null = null;
  lastBattle: LastBattle | null = null;
  /** Le dernier rejeu a-t-il reproduit exactement le combat ? (null : pas encore de rejeu terminé) */
  replayMatched: boolean | null = null;
  /** Titre, phrase et récompense du dernier bilan (gardés pour y revenir après « Revoir le combat »). */
  private lastPraise: Praise | null = null;

  constructor(private root: HTMLElement, private store: KeyValueStore) {
    const r = loadCampaign(store);
    this.data = r.data;
    if (r.status === 'restauree') this.loadNotice = `Sauvegarde restaurée (${r.reason}).`;
    audio.setVolumes(this.data.settings.volume, this.data.settings.music);
    // Temps de jeu : seulement onglet visible (un onglet oublié en arrière-plan ne compte pas).
    window.setInterval(() => {
      if (!document.hidden) this.data.stats.playSeconds += 30;
    }, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
  }

  /** Appli Android : ce que le bouton retour trouve à l'écran. */
  etatRetour(): EtatRetour {
    return { ecran: this.screen, fenetre: overlayOpen() };
  }

  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'titre' || a === 'carte') return this.go(a);
    if (a !== 'echap') return;
    // Même effet qu'Échap : la fenêtre du dessus se ferme, le dialogue passe, le combat annule ou met en pause.
    const cible = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
    cible.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  }

  /** Manette : le plateau a la main (pas de fenêtre ouverte). */
  boardActive(): boolean {
    return (this.screen === 'combat' || this.screen === 'rejeu') && !!this.battle && !overlayOpen();
  }

  menu(): void {
    this.battle?.menu();
  }

  cycleSkill(): void {
    if (this.battle && this.screen === 'combat') cycleSkill(this.battle);
  }

  /** Manette, bouton A : fait d'abord apparaître le curseur s'il n'est pas là. */
  padCursor(): boolean {
    return !!this.battle && this.screen === 'combat' && ensureCursor(this.battle);
  }

  /** Manette, bouton B hors du plateau : comme le bouton retour d'Android, sans quitter le jeu. */
  back(): void {
    const a = actionRetour(this.etatRetour());
    if (a !== 'quitter') this.retour(a);
  }

  /** Appli passée derrière : partie enregistrée, son coupé, et le combat attend en pause au retour. */
  veille(hidden: boolean): void {
    audio.sleep(hidden);
    if (!hidden) return;
    this.save();
    if ((this.screen === 'combat' || this.screen === 'rejeu') && !overlayOpen()) this.battle?.menu();
  }

  save(): void {
    if (!saveCampaign(this.store, this.data)) console.warn('Sauvegarde impossible sur cet appareil');
  }

  private reset(): void {
    this.battle?.destroy();
    this.battle = null;
    clear(this.root);
  }

  go(screen: 'titre' | 'carte' | 'camp'): void {
    this.reset();
    this.screen = screen;
    audio.startMusic(screen === 'titre' ? 'foret' : 'cote');
    if (screen === 'titre') titleScreen(this.root, this);
    else if (screen === 'carte') worldMapScreen(this.root, this);
    else campScreen(this.root, this);
    if (this.loadNotice) {
      const n = h('div', { class: 'toast show' }, this.loadNotice);
      this.root.append(n);
      window.setTimeout(() => n.remove(), 4000);
      this.loadNotice = null;
    }
  }

  /** Nouvelle partie : la mission 1 démarre aussitôt (elle sert de tutoriel), sans passer par la carte. */
  newGame(): void {
    const { settings, seenTutorial } = this.data;
    this.data = newCampaign();
    this.data.settings = settings;
    this.data.seenTutorial = seenTutorial;
    this.save();
    this.selectedMission = 'm1';
    void this.startMission(getMission('m1'));
  }

  openOptions(onClose?: () => void): void {
    optionsModal(
      this.root,
      this.data.settings,
      () => {
        this.save();
        if (this.battle) this.battle.renderer.showGrid = this.data.settings.showGrid;
      },
      () => {
        this.data = newCampaign();
        this.save();
        this.go('titre');
      },
      onClose,
    );
  }

  async startMission(m: MissionDef): Promise<void> {
    audio.unlock();
    const squad = squadFor(this.data, m);
    const state = createBattle(m, squad, this.data.heroes, this.data.settings.difficulty);
    this.data.battle = cloneBattle(state);
    this.save();
    await this.openBattle(state, m, true);
  }

  resumeBattle(): void {
    const b = this.data.battle;
    if (!b) return this.go('carte');
    void this.openBattle(cloneBattle(b), getMission(b.missionId), false);
  }

  private cycleSpeed(): number {
    const s = this.data.settings;
    s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1;
    this.save();
    return s.speed;
  }

  private async openBattle(state: BattleState, m: MissionDef, intro: boolean): Promise<void> {
    this.reset();
    this.screen = 'combat';
    this.selectedMission = m.id;
    const wrap = h('section', { class: 'screen battle-screen' });
    this.root.append(wrap);
    audio.startMusic(m.biome);
    const ctrl = new BattleController(wrap, state, m, {
      speed: () => this.testSpeed || this.data.settings.speed,
      cycleSpeed: () => this.cycleSpeed(),
      showGrid: () => this.data.settings.showGrid,
      autoplay: () => this.autoplay,
      onPhaseStart: (st) => {
        this.data.battle = cloneBattle(st);
        this.save();
      },
      onEnd: (st) => this.finishBattle(st, m),
      onMenu: () => this.battleMenu(m),
      // Premier combat : la main fantôme montre le premier geste, puis ne revient plus.
      guide: this.data.seenTutorial || this.autoplay ? undefined : { onDone: () => this.guideDone() },
    });
    this.battle = ctrl;
    if (intro && !this.autoplay) await playDialogue(wrap, m.intro, `Mission ${m.index} — ${m.name}`);
    if (this.battle === ctrl) ctrl.start();
  }

  private guideDone(): void {
    this.data.seenTutorial = true;
    this.save();
  }

  /** Menu de pause : la Rouille (ou le rejeu) attend vraiment que le joueur reprenne. */
  private battleMenu(m: MissionDef): void {
    const ctrl = this.battle;
    const resume = (): void => ctrl?.setPaused(false);
    ctrl?.setPaused(true);
    modal(this.root, 'Pause', h('p', {}, `Mission ${m.index} · ${m.name}`), [
      { label: 'Reprendre', cls: 'primary', testid: 'reprendre-combat', fn: resume },
      { label: 'Options', cls: 'ghost', fn: () => this.openOptions(resume) },
      { label: 'Conseils', cls: 'ghost', testid: 'conseils', fn: () => void tutorial(this.root).then(resume) },
      { label: 'Recommencer', cls: 'ghost', fn: () => void this.startMission(m) },
      {
        label: 'Quitter le combat',
        cls: 'danger',
        testid: 'quitter',
        fn: () => {
          this.data.battle = null;
          this.save();
          this.go('carte');
        },
      },
    ]);
  }

  private finishBattle(state: BattleState, m: MissionDef): void {
    const report = applyBattleResult(this.data, state, m);
    const ctrl = this.battle;
    this.lastBattle = ctrl ? { mission: m, report, opening: cloneBattle(ctrl.opening), actions: [...ctrl.journal], final: fingerprint(state) } : null;
    this.lastPraise = praise(state, m, report, this.data.stats.victories);
    this.save();
    this.showResults(m, report);
  }

  private showResults(m: MissionDef, report: BattleReport): void {
    this.reset();
    this.screen = 'resultats';
    const last = this.lastBattle;
    resultsScreen(
      this.root,
      m,
      report,
      this.lastPraise ?? { victory: report.victory, title: report.victory ? 'Victoire' : 'Défaite', line: '', next: '' },
      async () => {
        if (report.victory && !this.autoplay) await playDialogue(this.root, m.outro, 'Épilogue');
        this.go('carte');
      },
      () => void this.startMission(m),
      last && last.mission === m && last.actions.length > 0 ? () => this.watchReplay(last) : undefined,
    );
  }

  /** Revoir le combat qui vient de se terminer, à l'identique, puis revenir au bilan. */
  watchReplay(last: LastBattle): void {
    this.reset();
    this.screen = 'rejeu';
    this.replayMatched = null;
    const wrap = h('section', { class: 'screen battle-screen' });
    this.root.append(wrap);
    audio.startMusic(last.mission.biome);
    const back = (): void => this.showResults(last.mission, last.report);
    const ctrl = new BattleController(wrap, cloneBattle(last.opening), last.mission, {
      speed: () => this.testSpeed || this.data.settings.speed,
      cycleSpeed: () => this.cycleSpeed(),
      showGrid: () => this.data.settings.showGrid,
      autoplay: () => false,
      onPhaseStart: () => undefined,
      onEnd: (st) => {
        this.replayMatched = fingerprint(st) === last.final;
        if (!this.replayMatched) console.warn('Rejeu : le dénouement diffère du combat original');
        back();
      },
      onMenu: () => {
        ctrl.setPaused(true);
        modal(this.root, 'Rejeu', h('p', {}, `Mission ${last.mission.index} · ${last.mission.name}`), [
          { label: 'Continuer le rejeu', cls: 'primary', testid: 'continuer-rejeu', fn: () => ctrl.setPaused(false) },
          { label: 'Quitter le rejeu', cls: 'ghost', testid: 'quitter-rejeu', fn: back },
        ]);
      },
      replay: last.actions,
    });
    this.battle = ctrl;
    ctrl.start();
  }

  /** Mission suivante suggérée (pour les tests et le bouton Continuer). */
  nextMission(): MissionDef {
    return getMission(this.selectedMission);
  }

  squadPreview(m: MissionDef): string[] {
    return squadFor(this.data, m);
  }
}
