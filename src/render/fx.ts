import type { Pt } from './iso';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  glow: boolean;
}

interface Floater {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Tween {
  start: number;
  dur: number;
  update: (k: number) => void;
  resolve: () => void;
}

export const ease = {
  outCubic: (k: number) => 1 - Math.pow(1 - k, 3),
  inOut: (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  outBack: (k: number) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2),
};

/** Effets visuels : particules, nombres flottants, secousses et interpolations. */
export class Fx {
  particles: Particle[] = [];
  floaters: Floater[] = [];
  tweens: Tween[] = [];
  shake = 0;
  speed = 1;
  now = 0;
  /** Limite de particules pour garder 60 i/s sur mobile. */
  maxParticles = 260;

  get busy(): boolean {
    return this.tweens.length > 0 || this.particles.length > 0 || this.floaters.length > 0 || this.shake > 0.2;
  }

  tween(dur: number, update: (k: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({ start: this.now, dur: Math.max(1, dur / this.speed), update, resolve });
    });
  }

  wait(ms: number): Promise<void> {
    return this.tween(ms, () => undefined);
  }

  burst(p: Pt, color: string, count: number, power = 1, glow = false): void {
    for (let i = 0; i < count && this.particles.length < this.maxParticles; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (60 + Math.random() * 160) * power;
      this.particles.push({
        x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - 80 * power,
        life: 0, max: 0.45 + Math.random() * 0.45, color, size: 3 + Math.random() * 4, gravity: 320, glow,
      });
    }
  }

  sparkle(p: Pt, color: string, count: number): void {
    for (let i = 0; i < count && this.particles.length < this.maxParticles; i++) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 70, y: p.y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 20,
        vy: -40 - Math.random() * 70, life: 0, max: 0.7 + Math.random() * 0.6, color, size: 2 + Math.random() * 3,
        gravity: -20, glow: true,
      });
    }
  }

  float(p: Pt, text: string, color: string, size = 34): void {
    this.floaters.push({ text, x: p.x, y: p.y, life: 0, max: 1.1, color, size });
  }

  addShake(amount: number): void {
    this.shake = Math.min(18, this.shake + amount);
  }

  update(dtMs: number): void {
    this.now += dtMs;
    const dt = (dtMs / 1000) * this.speed;
    for (const t of [...this.tweens]) {
      const k = Math.min(1, (this.now - t.start) / t.dur);
      t.update(k);
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(t), 1);
        t.resolve();
      }
    }
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
    for (const f of this.floaters) {
      f.life += dt;
      f.y -= 55 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life < f.max);
    this.shake *= Math.pow(0.02, dt);
    if (this.shake < 0.2) this.shake = 0;
  }

  drawWorld(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const k = f.life / f.max;
      const pop = k < 0.15 ? ease.outBack(k / 0.15) : 1;
      ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.font = `900 ${Math.round(f.size * pop)}px Nunito, system-ui, sans-serif`;
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#141A2E';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.shake * 2, y: (Math.random() - 0.5) * this.shake * 2 };
  }
}
