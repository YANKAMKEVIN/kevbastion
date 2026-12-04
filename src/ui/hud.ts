import { getSkill } from '../core/skills';
import type { StatusKind, Unit } from '../core/types';
import { ENEMIES, HEROES } from '../data/units';
import { assetUrl, portraitPath } from '../render/assets';
import { clear, h } from './dom';
import { RustFrame } from './habillage/rouille';
import { icon } from './icons';

export interface HudCallbacks {
  onSkill(id: string): void;
  onWait(): void;
  onUndo(): void;
  onEndTurn(): void;
  onConfirm(): void;
  onCancel(): void;
  onMenu(): void;
  onSpeed(): void;
  onPick(id: string): void;
}

export interface PreviewLine {
  name: string;
  value: string;
  kind: 'degats' | 'soin' | 'statut';
  ko: boolean;
  tags: string[];
}

const STATUS_NAME: Record<StatusKind, string> = {
  provoque: 'Provoqué', etourdi: 'Étourdi', brulure: 'Brûlure', garde: 'Garde', inspire: 'Inspiré', hate: 'Hâte',
};

export function unitName(u: Unit): string {
  if (u.team === 'heros' && !u.isObject) return HEROES[u.kind as keyof typeof HEROES]?.name ?? u.kind;
  return ENEMIES[u.kind as keyof typeof ENEMIES]?.name ?? u.kind;
}

/** Interface de combat (DOM au-dessus du canvas). */
export class Hud {
  root: HTMLElement;
  private top: HTMLElement;
  private objective: HTMLElement;
  private turn: HTMLElement;
  private panel: HTMLElement;
  private actions: HTMLElement;
  /** Attendre et Annuler le déplacement : à part, pour rester visibles sur les petits écrans. */
  private minor: HTMLElement;
  private endBtn: HTMLButtonElement;
  private preview: HTMLElement;
  private bannerEl: HTMLElement;
  private toastEl: HTMLElement;
  private roster: HTMLElement;
  private rust: RustFrame;
  speedBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, private cb: HudCallbacks) {
    this.objective = h('div', { class: 'hud-objective' });
    this.turn = h('div', { class: 'hud-turn' });
    this.roster = h('div', { class: 'hud-roster' });
    this.speedBtn = h('button', { class: 'btn-icon', 'aria-label': 'Vitesse', onclick: () => cb.onSpeed(), html: icon('vitesse', 22) });
    this.top = h(
      'header',
      { class: 'hud-top' },
      // Bannière de mission : le tour et l'objectif, brodés sur une étoffe pendue en haut de l'écran.
      h('div', { class: 'hud-top-info' }, h('div', { class: 'hud-banniere' }, this.turn, this.objective), this.roster),
      h('div', { class: 'hud-top-btns' }, this.speedBtn, h('button', { class: 'btn-icon', 'aria-label': 'Menu', 'data-testid': 'menu', onclick: () => cb.onMenu(), html: icon('menu', 22) })),
    );
    this.panel = h('div', { class: 'hud-unit' });
    this.actions = h('div', { class: 'hud-actions' });
    this.minor = h('div', { class: 'hud-minor' });
    this.endBtn = h('button', { class: 'btn-end', 'data-testid': 'fin-tour', onclick: () => cb.onEndTurn() });
    this.endBtn.innerHTML = `${icon('fin', 20)}<span>Fin du tour</span>`;
    this.preview = h('div', { class: 'hud-preview hidden' });
    this.bannerEl = h('div', { class: 'banner hidden' });
    this.toastEl = h('div', { class: 'toast hidden' });
    const bottom = h('footer', { class: 'hud-bottom' }, this.panel, this.actions, this.minor, this.endBtn);
    this.root = h('div', { class: 'hud' });
    // La Rouille ronge les bords de l'écran, sous les commandes (elle ne gêne ni la lecture ni les touchers).
    // En combat elle ne bouge que lorsqu'elle avance : pas de boucle au repos par-dessus le plateau.
    this.rust = new RustFrame(this.root);
    this.root.append(this.top, this.preview, this.bannerEl, this.toastEl, bottom);
    parent.append(this.root);
  }

  setTop(turnText: string, objectiveText: string): void {
    this.turn.textContent = turnText;
    this.objective.textContent = objectiveText;
  }

  /** Mini-portraits des héros : qui peut encore agir ce tour. */
  setRoster(heroes: { id: string; kind: string; ready: boolean; hp: number; maxHp: number }[], selected: string | null): void {
    clear(this.roster);
    for (const u of heroes) {
      const b = h('button', {
        class: `roster-hero ${u.ready ? 'ready' : 'done'} ${u.id === selected ? 'sel' : ''}`,
        'aria-label': `${HEROES[u.kind as keyof typeof HEROES]?.name ?? u.kind}, ${u.hp}/${u.maxHp} PV${u.ready ? '' : ', a déjà agi'}`,
        'data-testid': `roster-${u.id}`,
        onclick: () => this.cb.onPick(u.id),
      });
      const img = h('img', { src: assetUrl(portraitPath(u.kind)), alt: '' });
      img.onerror = () => img.classList.add('missing');
      b.append(img, h('span', { class: 'roster-hp', style: `width:${Math.round((u.hp / u.maxHp) * 100)}%` }));
      this.roster.append(b);
    }
  }

  /** Avancée de la Rouille sur le cadre (0 à 1, voir core/corrosion.ts). */
  setRust(level: number): void {
    this.rust.setLevel(level);
  }

  setSpeed(speed: number): void {
    this.speedBtn.dataset.speed = String(speed);
    this.speedBtn.title = `Vitesse ×${speed}`;
  }

  setEndTurn(enabled: boolean, pulse: boolean): void {
    this.endBtn.disabled = !enabled;
    this.endBtn.classList.toggle('pulse', pulse && enabled);
  }

  showUnit(u: Unit | null, opts: { own: boolean; activeSkill: string | null; canAct: boolean }): void {
    clear(this.panel);
    clear(this.actions);
    clear(this.minor);
    this.panel.classList.toggle('empty', !u);
    if (!u) {
      this.panel.append(h('div', { class: 'hud-hint' }, 'Touchez un héros pour le sélectionner.'));
      return;
    }
    const img = h('img', { class: 'portrait', alt: '', src: assetUrl(portraitPath(u.kind)) });
    img.onerror = () => img.classList.add('missing');
    const ratio = u.hp / u.maxHp;
    this.panel.append(
      h('div', { class: `portrait-frame ${u.team}` }, img),
      h(
        'div',
        { class: 'unit-info' },
        h('div', { class: 'unit-name' }, unitName(u), h('span', { class: 'unit-level' }, `Niv. ${u.level}`)),
        h('div', { class: 'hpbar' }, h('div', { class: `hpfill ${u.team}`, style: `width:${Math.round(ratio * 100)}%` }), h('span', {}, `${u.hp} / ${u.maxHp}`)),
        h(
          'div',
          { class: 'unit-stats' },
          h('span', { title: 'Attaque' }, `⚔ ${u.atk}`),
          h('span', { title: 'Défense' }, `⛨ ${u.def}`),
          h('span', { title: 'Déplacement' }, `➜ ${u.mov}`),
          ...u.statuses.map((s) => h('span', { class: `chip st-${s.kind}` }, STATUS_NAME[s.kind])),
        ),
      ),
    );
    if (!opts.own) {
      const s = u.skills.map((id) => getSkill(id));
      this.actions.append(
        h('div', { class: 'foe-skills' }, ...s.map((sk) => h('div', { class: 'foe-skill' }, h('b', {}, sk.name), ' — ', sk.desc))),
      );
      return;
    }
    for (const id of u.skills) {
      const sk = getSkill(id);
      const cd = u.cooldowns[id] ?? 0;
      const btn = h('button', {
        class: `skill ${opts.activeSkill === id ? 'active' : ''}`,
        'data-skill': id,
        disabled: !opts.canAct || cd > 0,
        title: sk.desc,
        onclick: () => this.cb.onSkill(id),
      });
      btn.innerHTML = `${icon(sk.icon, 26)}<span class="skill-name">${sk.name}</span>${cd > 0 ? `<span class="cd">${cd}</span>` : ''}`;
      this.actions.append(btn);
    }
    const wait = h('button', { class: 'skill minor', 'data-testid': 'attendre', disabled: !opts.canAct, onclick: () => this.cb.onWait() });
    wait.innerHTML = `${icon('attendre', 22)}<span class="skill-name">Attendre</span>`;
    this.minor.append(wait);
    if (u.moved && !u.acted && u.lastPos) {
      const undo = h('button', { class: 'skill minor', 'data-testid': 'annuler-deplacement', onclick: () => this.cb.onUndo() });
      undo.innerHTML = `${icon('annuler', 22)}<span class="skill-name">Annuler</span>`;
      this.minor.append(undo);
    }
  }

  showSkillHelp(skillId: string | null): void {
    if (!skillId) return;
    const sk = getSkill(skillId);
    this.toast(`${sk.name} : ${sk.desc}`);
  }

  showPreview(lines: PreviewLine[] | null): void {
    clear(this.preview);
    this.preview.classList.toggle('hidden', !lines);
    if (!lines) return;
    const list = h('div', { class: 'preview-list' });
    if (lines.length === 0) list.append(h('div', { class: 'preview-line' }, 'Aucune cible dans la zone.'));
    for (const l of lines)
      list.append(
        h(
          'div',
          { class: `preview-line ${l.kind}` },
          h('span', { class: 'pl-name' }, l.name),
          h('span', { class: 'pl-val' }, l.value, l.ko ? h('em', {}, ' KO') : null),
          l.tags.length ? h('span', { class: 'pl-tags' }, l.tags.join(' · ')) : null,
        ),
      );
    this.preview.append(
      list,
      h(
        'div',
        { class: 'preview-btns' },
        h('button', { class: 'btn ghost', 'data-testid': 'retour-cible', onclick: () => this.cb.onCancel() }, 'Retour'),
        h('button', { class: 'btn primary', 'data-testid': 'confirmer', onclick: () => this.cb.onConfirm() }, 'Confirmer'),
      ),
    );
  }

  banner(title: string, sub: string, cls = ''): void {
    this.bannerEl.className = `banner show ${cls}`;
    this.bannerEl.innerHTML = '';
    this.bannerEl.append(h('div', { class: 'banner-title' }, title), h('div', { class: 'banner-sub' }, sub));
    window.setTimeout(() => this.bannerEl.classList.remove('show'), 1300);
  }

  toast(text: string, ms = 2600): void {
    this.toastEl.textContent = text;
    this.toastEl.className = 'toast show';
    window.clearTimeout(Number(this.toastEl.dataset.t ?? 0));
    this.toastEl.dataset.t = String(window.setTimeout(() => (this.toastEl.className = 'toast hidden'), ms));
  }

  /** Bandeau « Rejeu » : on revoit un combat terminé, action par action. */
  setReplay(done: number, total: number): void {
    let badge = this.top.querySelector<HTMLElement>('.hud-replay');
    if (!badge) {
      badge = h('div', { class: 'hud-replay', 'data-testid': 'badge-rejeu' });
      this.top.querySelector('.hud-top-info')?.prepend(badge);
      this.root.classList.add('replay');
    }
    badge.textContent = `Rejeu · ${done} / ${total}`;
    badge.style.setProperty('--progress', `${total ? Math.round((done / total) * 100) : 0}%`);
  }

  setBusy(busy: boolean): void {
    this.root.classList.toggle('busy', busy);
  }

  destroy(): void {
    this.root.remove();
  }
}
