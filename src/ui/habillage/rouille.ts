import { h } from '../dom';

/** Générateur déterministe (même cadre à chaque lancement : les captures de référence restent stables). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** Point du bord d'un carré unité centré, pour p dans [0, 4) : on fait le tour dans le sens des aiguilles. */
function onSquare(p: number): [number, number] {
  const side = Math.floor(p) % 4;
  const u = (p - Math.floor(p)) * 2 - 1;
  if (side === 0) return [u, -1];
  if (side === 1) return [1, u];
  if (side === 2) return [-u, 1];
  return [-1, -u];
}

/**
 * Cadre rongé, en unités de pourcentage (viewBox 100 × 100 étiré sur l'écran) : un rectangle plein dont on
 * retire un trou au bord irrégulier, plus profond dans les coins, puis quelques piqûres autour.
 * `tx`, `ty` : épaisseur moyenne sur les côtés et en haut / en bas.
 */
export function rustFramePaths(seed: number, tx: number, ty: number): { layers: string[]; specks: { x: number; y: number; r: number; tone: number }[] } {
  const rand = seeded(seed);
  // Bord organique : deux ondes lentes et une courte, de phases tirées au sort, plus un grain fin.
  const waves = [3, 7, 17].map((f) => ({ f, ph: rand() * Math.PI * 2 }));
  const n = 320;
  const bites: { p: number; d: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p = (i / n) * 4;
    const [cx, cy] = onSquare(p);
    const corner = Math.min(Math.abs(cx), Math.abs(cy)) ** 4;
    const t = (p / 4) * Math.PI * 2;
    const wave = 0.5 * Math.sin(waves[0]!.f * t + waves[0]!.ph) + 0.3 * Math.sin(waves[1]!.f * t + waves[1]!.ph) + 0.2 * Math.sin(waves[2]!.f * t + waves[2]!.ph);
    bites.push({ p, d: (0.62 + 0.3 * wave + 0.16 * rand()) * (1 + 1.1 * corner) });
  }
  const ring = (k: number): string => {
    const pts = bites.map(({ p, d }) => {
      const [cx, cy] = onSquare(p);
      return `${r2(50 + (50 - tx * d * k) * cx)} ${r2(50 + (50 - ty * d * k) * cy)}`;
    });
    return `M-6 -6H106V106H-6ZM${pts.join('L')}Z`;
  };
  const specks = Array.from({ length: 64 }, () => {
    const p = rand() * 4;
    const [cx, cy] = onSquare(p);
    const d = 0.5 + rand() * 0.6;
    return { x: r2(50 + (50 - tx * d) * cx), y: r2(50 + (50 - ty * d) * cy), r: r2(0.2 + rand() * 0.5), tone: Math.floor(rand() * 3) };
  });
  return { layers: [ring(1), ring(0.74), ring(0.42)], specks };
}

const TONES = ['#5E2A14', '#B4532A', '#4E6B5A'];

function frameSvg(cls: string, seed: number, tx: number, ty: number): string {
  const { layers, specks } = rustFramePaths(seed, tx, ty);
  const dots = specks.map((s) => `<ellipse cx="${s.x}" cy="${s.y}" rx="${r2((s.r * tx) / 6)}" ry="${r2((s.r * ty) / 6)}" fill="${TONES[s.tone] ?? TONES[0]}"/>`).join('');
  return (
    `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
    `<path fill-rule="evenodd" fill="#5E2A14" fill-opacity=".9" d="${layers[0]}"/>` +
    `<path fill-rule="evenodd" fill="#B4532A" d="${layers[1]}"/>` +
    `<path fill-rule="evenodd" fill="#C9713F" fill-opacity=".55" d="${layers[2]}"/>${dots}</svg>`
  );
}

/**
 * La Rouille ronge les bords de l'écran : un cadre corrodé posé par-dessus la scène, qui s'avance à mesure
 * que `level` monte (0 : à peine aux coins, 1 : tout le tour). Seuls `transform` et `opacity` bougent ;
 * rien ne prend les touchers. Au repos, le cadre « respire » lentement (coupé en mouvement réduit).
 */
export class RustFrame {
  readonly el: HTMLElement;
  private level = -1;

  constructor(parent: HTMLElement, level = 0) {
    this.el = h('div', { class: 'rouille-bords', 'aria-hidden': 'true', 'data-testid': 'rouille', html: `<div class="rb-avance">${frameSvg('rb-debout', 7, 6.5, 3.4)}${frameSvg('rb-couche', 11, 3.4, 6.5)}</div>` });
    parent.append(this.el);
    this.setLevel(level);
  }

  /** Avancée de 0 à 1 (bornée) ; n'écrit dans le DOM que si elle change. */
  setLevel(level: number): void {
    const v = Math.round(Math.min(1, Math.max(0, level)) * 100) / 100;
    if (v === this.level) return;
    this.level = v;
    this.el.style.setProperty('--rouille', String(v));
    this.el.dataset.niveau = String(v);
  }

  destroy(): void {
    this.el.remove();
  }
}
