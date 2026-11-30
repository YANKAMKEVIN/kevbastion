/** Sons synthétisés en direct (WebAudio) : aucun fichier à télécharger, idéal sur mobile. */
export type SfxName =
  | 'clic' | 'select' | 'pas' | 'epee' | 'fleche' | 'magie' | 'soin' | 'explosion' | 'choc'
  | 'mort' | 'tour' | 'victoire' | 'defaite' | 'niveau' | 'achat' | 'erreur';

type Voice = { f: number; to?: number; type: OscillatorType; dur: number; gain: number; delay?: number; noise?: boolean };

const BANK: Record<SfxName, Voice[]> = {
  clic: [{ f: 660, type: 'triangle', dur: 0.05, gain: 0.25 }],
  select: [{ f: 520, to: 780, type: 'triangle', dur: 0.09, gain: 0.25 }],
  pas: [{ f: 140, to: 90, type: 'sine', dur: 0.06, gain: 0.25 }],
  epee: [{ f: 900, to: 200, type: 'sawtooth', dur: 0.12, gain: 0.18 }, { f: 0, type: 'sine', dur: 0.1, gain: 0.25, noise: true }],
  fleche: [{ f: 1400, to: 500, type: 'triangle', dur: 0.14, gain: 0.15 }],
  magie: [{ f: 400, to: 1200, type: 'sine', dur: 0.3, gain: 0.2 }, { f: 600, to: 1800, type: 'triangle', dur: 0.3, gain: 0.08, delay: 0.05 }],
  soin: [{ f: 660, type: 'sine', dur: 0.15, gain: 0.18 }, { f: 880, type: 'sine', dur: 0.15, gain: 0.16, delay: 0.1 }, { f: 1320, type: 'sine', dur: 0.25, gain: 0.12, delay: 0.2 }],
  explosion: [{ f: 0, type: 'sine', dur: 0.45, gain: 0.4, noise: true }, { f: 90, to: 40, type: 'sine', dur: 0.4, gain: 0.35 }],
  choc: [{ f: 160, to: 60, type: 'square', dur: 0.12, gain: 0.2 }, { f: 0, type: 'sine', dur: 0.08, gain: 0.2, noise: true }],
  mort: [{ f: 300, to: 60, type: 'sawtooth', dur: 0.5, gain: 0.18 }],
  tour: [{ f: 392, type: 'triangle', dur: 0.18, gain: 0.18 }, { f: 523, type: 'triangle', dur: 0.25, gain: 0.18, delay: 0.12 }],
  victoire: [523, 659, 784, 1047].map((f, i) => ({ f, type: 'triangle' as OscillatorType, dur: 0.35, gain: 0.2, delay: i * 0.13 })),
  defaite: [392, 330, 262].map((f, i) => ({ f, type: 'sine' as OscillatorType, dur: 0.5, gain: 0.2, delay: i * 0.22 })),
  niveau: [659, 784, 988, 1319].map((f, i) => ({ f, type: 'square' as OscillatorType, dur: 0.12, gain: 0.08, delay: i * 0.07 })),
  achat: [{ f: 988, type: 'square', dur: 0.07, gain: 0.1 }, { f: 1319, type: 'square', dur: 0.12, gain: 0.1, delay: 0.07 }],
  erreur: [{ f: 180, type: 'square', dur: 0.12, gain: 0.12 }],
};

const SCALES: Record<string, number[]> = {
  foret: [0, 2, 4, 7, 9], cote: [0, 2, 4, 5, 7, 9], marais: [0, 3, 5, 7, 10], forge: [0, 1, 5, 7, 8], citadelle: [0, 3, 5, 6, 10],
};

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  volume = 0.7;
  music = 0.5;

  /** Appli passée derrière (ou revenue) : le son s'arrête puis reprend où il en était. */
  sleep(on: boolean): void {
    if (!this.ctx) return;
    void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  /** Doit être appelé depuis un geste utilisateur (politique des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.music * 0.35;
    this.musicGain.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }

  setVolumes(volume: number, music: number): void {
    this.volume = volume;
    this.music = music;
    if (this.master) this.master.gain.value = volume;
    if (this.musicGain) this.musicGain.gain.value = music * 0.35;
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.volume <= 0) return;
    const t0 = ctx.currentTime;
    for (const v of BANK[name]) {
      const start = t0 + (v.delay ?? 0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(v.gain, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + v.dur);
      g.connect(this.master);
      if (v.noise && this.noise) {
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 1200;
        src.connect(filt).connect(g);
        src.start(start);
        src.stop(start + v.dur);
      } else {
        const o = ctx.createOscillator();
        o.type = v.type;
        o.frequency.setValueAtTime(v.f, start);
        if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, start + v.dur);
        o.connect(g);
        o.start(start);
        o.stop(start + v.dur + 0.02);
      }
    }
  }

  /** Musique d'ambiance générative : nappe + arpège lent dans la gamme du biome. */
  startMusic(mood: string): void {
    this.stopMusic();
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const scale = SCALES[mood] ?? SCALES.foret ?? [0, 2, 4, 7, 9];
    const root = mood === 'forge' || mood === 'citadelle' ? 110 : 146.83;
    let step = 0;
    const tick = () => {
      if (!this.ctx || !this.musicGain) return;
      const t = this.ctx.currentTime;
      const deg = scale[(step * 3 + (step % 2)) % scale.length] ?? 0;
      const f = root * Math.pow(2, deg / 12) * (step % 4 === 0 ? 1 : 2);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + 1.7);
      if (step % 8 === 0) {
        for (const iv of [0, 7, 12]) {
          const p = this.ctx.createOscillator();
          const pg = this.ctx.createGain();
          p.type = 'sine';
          p.frequency.value = (root / 2) * Math.pow(2, iv / 12);
          pg.gain.setValueAtTime(0.0001, t);
          pg.gain.exponentialRampToValueAtTime(0.07, t + 1.2);
          pg.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
          p.connect(pg).connect(this.musicGain);
          p.start(t);
          p.stop(t + 5.6);
        }
      }
      step++;
    };
    tick();
    this.musicTimer = window.setInterval(tick, 700);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

export const audio = new Audio();
