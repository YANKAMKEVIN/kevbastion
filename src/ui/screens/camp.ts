import { heroStats } from '../../core/factory';
import { MAX_UPGRADE, XP_PER_LEVEL, buyUpgrade, upgradeCost, type UpgradeKind } from '../../core/progression';
import { MISSIONS } from '../../data/missions';
import { HERO_ORDER, HEROES } from '../../data/units';
import { getSkill } from '../../core/skills';
import { audio } from '../../audio/sfx';
import { assetUrl, cssAssetUrl, portraitPath } from '../../render/assets';
import type { HeroId } from '../../core/types';
import type { AppApi } from '../api';
import { h } from '../dom';
import { icon } from '../icons';

const UP: Record<UpgradeKind, { name: string; desc: string }> = {
  vigueur: { name: 'Vigueur', desc: '+4 PV' },
  force: { name: 'Force', desc: '+1 attaque' },
  armure: { name: 'Armure', desc: '+1 défense' },
};

export function campScreen(root: HTMLElement, app: AppApi): void {
  const d = app.data;
  const mission = MISSIONS.find((m) => m.id === app.selectedMission) ?? MISSIONS[0];
  const size = mission?.squadSize ?? 4;
  const list = h('div', { class: 'hero-grid' });
  const wallet = h('span', { class: 'eclat' });
  const info = h('p', { class: 'camp-info' });
  const render = () => {
    wallet.textContent = `◆ ${d.eclats}`;
    info.textContent = `Escouade : ${d.squad.length} / ${size} — touchez « Engager » pour composer l’équipe de la mission ${mission?.index ?? 1}.`;
    list.innerHTML = '';
    for (const id of HERO_ORDER) list.append(card(id));
  };
  const toggle = (id: HeroId) => {
    const i = d.squad.indexOf(id);
    if (i >= 0) {
      if (d.squad.length > 1) d.squad.splice(i, 1);
    } else if (d.squad.length < size) d.squad.push(id);
    else {
      d.squad.shift();
      d.squad.push(id);
    }
    audio.play('select');
    app.save();
    render();
  };
  const card = (id: HeroId): HTMLElement => {
    const def = HEROES[id];
    const unlocked = d.unlocked.includes(id);
    if (!unlocked) return h('article', { class: 'hero-card locked' }, h('div', { class: 'hc-lock' }, '?'), h('div', { class: 'hc-name' }, 'À découvrir'));
    const p = d.heroes[id];
    const st = heroStats(id, p);
    const inSquad = d.squad.includes(id);
    const ups = h('div', { class: 'hc-ups' });
    for (const k of ['vigueur', 'force', 'armure'] as UpgradeKind[]) {
      const rank = p.upgrades[k];
      const cost = upgradeCost(rank);
      const maxed = rank >= MAX_UPGRADE;
      ups.append(
        h(
          'button',
          {
            class: 'up-btn',
            disabled: maxed || d.eclats < cost,
            title: UP[k].desc,
            onclick: () => {
              if (buyUpgrade(d, id, k)) {
                audio.play('achat');
                app.save();
                render();
              }
            },
          },
          // Le nom, puis les rangs sur leur propre ligne : la mise en page ne dépend pas de la largeur des pastilles.
          h('span', { class: 'up-name' }, `${UP[k].name} `, h('span', { class: 'up-rank' }, `${'●'.repeat(rank)}${'○'.repeat(MAX_UPGRADE - rank)}`)),
          h('span', { class: 'up-cost' }, maxed ? 'max' : `◆ ${cost}`),
        ),
      );
    }
    return h(
      'article',
      { class: `hero-card ${inSquad ? 'in-squad' : ''}`, style: `--hc:${def.color}` },
      h('div', { class: 'hc-portrait' }, h('img', { src: assetUrl(portraitPath(id)), alt: def.name })),
      h(
        'div',
        { class: 'hc-body' },
        h('div', { class: 'hc-name' }, def.name, h('span', { class: 'hc-title' }, ` ${def.title}`)),
        h('div', { class: 'hc-level' }, `Niveau ${p.level}`, h('div', { class: 'xpbar' }, h('div', { style: `width:${(p.xp / XP_PER_LEVEL) * 100}%` }))),
        h('div', { class: 'hc-stats' }, `PV ${st.hp} · ⚔ ${st.atk} · ⛨ ${st.def} · ➜ ${st.mov}`),
        h('p', { class: 'hc-bio' }, def.bio),
        h('div', { class: 'hc-skills' }, ...def.skills.map((s) => {
          const sk = getSkill(s);
          return h('span', { class: 'hc-skill', title: sk.desc, html: `${icon(sk.icon, 18)} ${sk.name}` });
        })),
        ups,
        h('button', { class: `btn ${inSquad ? 'primary' : 'ghost'} small`, 'data-testid': `engager-${id}`, onclick: () => toggle(id) }, inSquad ? 'Dans l’escouade ✓' : 'Engager'),
      ),
    );
  };
  root.append(
    h(
      'section',
      { class: 'screen camp-screen', style: `--bg:${cssAssetUrl('ui/camp.webp')}` },
      h(
        'header',
        { class: 'screen-top' },
        h('button', { class: 'btn-icon', 'aria-label': 'Retour', 'data-testid': 'retour-carte', onclick: () => app.go('carte'), html: icon('annuler', 22) }),
        h('h1', {}, 'Campement de la Lanterne'),
        h('div', { class: 'wallet' }, wallet),
      ),
      info,
      list,
    ),
  );
  render();
}
