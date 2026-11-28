/**
 * Boucle d'affichage économe pour mobile :
 * - plein régime seulement pendant les animations ou juste après une entrée (invalidate) ;
 * - au repos, l'ambiance (respiration, pulsations) est redessinée à cadence réduite ;
 * - arrêt complet quand l'onglet est caché, reprise sans saut de temps.
 */

export interface LoopEnv {
  requestFrame(cb: (t: number) => void): number;
  cancelFrame(id: number): void;
  isHidden(): boolean;
  /** Abonnement aux changements de visibilité ; renvoie la fonction de désabonnement. */
  onVisibility(cb: () => void): () => void;
  /** Horloge pour mesurer le coût du dessin (performance.now par défaut). */
  now?(): number;
}

export function browserLoopEnv(): LoopEnv {
  return {
    requestFrame: (cb) => requestAnimationFrame(cb),
    cancelFrame: (id) => cancelAnimationFrame(id),
    isHidden: () => document.hidden,
    onVisibility: (cb) => {
      document.addEventListener('visibilitychange', cb);
      return () => document.removeEventListener('visibilitychange', cb);
    },
  };
}

/** Intervalle entre deux images d'ambiance au repos (≈ 30 i/s). */
export const AMBIENT_INTERVAL = 1000 / 30;
/** Pas de temps maximal transmis au rendu (évite les sauts après un ralentissement). */
export const MAX_DT = 50;
/** Tolérance sur la cadence d'ambiance (gigue des écrans, arrondis) : 2 images à 60 Hz = 1 dessin. */
const FRAME_SLACK = 2;
/** Nombre de dessins gardés pour les mesures (tampon circulaire, aucune allocation par image). */
const COST_SAMPLES = 240;

/** Mesures du rendu : coût du dessin en millisecondes sur les derniers dessins. */
export interface LoopPerf {
  draws: number;
  samples: number;
  meanMs: number;
  p95Ms: number;
  maxMs: number;
}

export class FrameLoop {
  /** Nombre d'images effectivement dessinées (mesure de perf et tests). */
  draws = 0;
  private raf = 0;
  private last = 0;
  private sinceDraw = 0;
  private dirty = true;
  private running = false;
  private unsubscribe: (() => void) | null = null;
  private costs = new Float64Array(COST_SAMPLES);
  private costCount = 0;
  private now: () => number;

  constructor(
    private draw: (dt: number) => void,
    private animating: () => boolean,
    private env: LoopEnv = browserLoopEnv(),
    private ambientInterval = AMBIENT_INTERVAL,
  ) {
    this.now = env.now ? () => (env.now as () => number)() : () => performance.now();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.unsubscribe = this.env.onVisibility(this.onVisibility);
    if (!this.env.isHidden()) this.schedule();
  }

  stop(): void {
    this.running = false;
    this.env.cancelFrame(this.raf);
    this.raf = 0;
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Demande un redessin à la prochaine image (entrée joueur, changement d'état…). */
  invalidate(): void {
    this.dirty = true;
  }

  /** Coût du dessin sur les derniers dessins (moyenne, 95e centile, pire cas). */
  perf(): LoopPerf {
    const n = Math.min(this.costCount, COST_SAMPLES);
    const xs = Array.from(this.costs.subarray(0, n)).sort((a, b) => a - b);
    const sum = xs.reduce((a, b) => a + b, 0);
    return {
      draws: this.draws,
      samples: n,
      meanMs: n ? sum / n : 0,
      p95Ms: n ? (xs[Math.min(n - 1, Math.floor(n * 0.95))] as number) : 0,
      maxMs: n ? (xs[n - 1] as number) : 0,
    };
  }

  /** Remet les mesures à zéro (début d'une fenêtre de mesure). */
  resetPerf(): void {
    this.costCount = 0;
  }

  get active(): boolean {
    return this.raf !== 0;
  }

  private schedule(): void {
    if (this.raf === 0) this.raf = this.env.requestFrame(this.frame);
  }

  private frame = (t: number): void => {
    this.raf = 0;
    if (!this.running || this.env.isHidden()) return;
    const dt = this.last ? Math.max(0, t - this.last) : 16;
    this.last = t;
    this.sinceDraw += dt;
    if (this.dirty || this.animating() || this.sinceDraw >= this.ambientInterval - FRAME_SLACK) {
      const t0 = this.now();
      this.draw(Math.min(MAX_DT, this.sinceDraw));
      this.costs[this.costCount++ % COST_SAMPLES] = this.now() - t0;
      this.draws++;
      this.dirty = false;
      this.sinceDraw = 0;
    }
    this.schedule();
  };

  private onVisibility = (): void => {
    if (!this.running) return;
    if (this.env.isHidden()) {
      this.env.cancelFrame(this.raf);
      this.raf = 0;
    } else {
      // Reprise : on repart d'un pas de temps neutre au lieu du temps passé caché.
      this.last = 0;
      this.sinceDraw = 0;
      this.dirty = true;
      this.schedule();
    }
  };
}

/** Résolution du canevas : DPR plafonné à 2 et budget de pixels pour les grands écrans haute densité. */
export function canvasResolution(cssW: number, cssH: number, devicePixelRatio: number, maxPixels = 4_000_000): { width: number; height: number; dpr: number } {
  let dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
  const area = Math.max(1, cssW * cssH);
  if (area * dpr * dpr > maxPixels) dpr = Math.max(1, Math.sqrt(maxPixels / area));
  return { width: Math.round(cssW * dpr), height: Math.round(cssH * dpr), dpr };
}
