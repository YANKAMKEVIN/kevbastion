import type { BattleReport } from '../../core/progression';
import { HEROES } from '../../data/units';
import type { MissionDef } from '../../data/missions';
import { audio } from '../../audio/sfx';
import { assetUrl, portraitPath } from '../../render/assets';
import { h, stars } from '../dom';

export function resultsScreen(root: HTMLElement, mission: MissionDef, r: BattleReport, onContinue: () => void, onRetry: () => void, onReview?: () => void): void {
  const xpRows = r.xp.map((x) =>
    h(
      'div',
      { class: `res-hero ${x.to > x.from ? 'lvl' : ''}` },
      h('img', { src: assetUrl(portraitPath(x.hero)), alt: '' }),
      h('span', { class: 'rh-name' }, HEROES[x.hero].name),
      h('span', { class: 'rh-xp' }, `+${x.gained} XP`),
      x.to > x.from ? h('span', { class: 'rh-up' }, `Niveau ${x.to} !`) : h('span', { class: 'rh-lv' }, `Niv. ${x.to}`),
    ),
  );
  if (r.xp.some((x) => x.to > x.from)) window.setTimeout(() => audio.play('niveau'), 900);
  root.append(
    h(
      'section',
      { class: `screen results ${r.victory ? 'win' : 'lose'}`, 'data-testid': 'resultats' },
      h(
        'div',
        { class: 'res-card' },
        h('div', { class: 'res-kicker' }, `Mission ${mission.index} · ${mission.name}`),
        h('h1', {}, r.victory ? 'Victoire' : 'Défaite'),
        r.victory ? h('div', { class: 'res-stars', html: stars(r.stars) }) : h('p', { class: 'res-tip' }, 'Les héros gardent la moitié de l’expérience gagnée. Renforcez-vous au campement et réessayez.'),
        h('div', { class: 'res-loot' }, `◆ +${r.eclats} éclats`, r.firstClear ? h('span', { class: 'res-first' }, 'Première victoire !') : null),
        r.unlocked ? h('div', { class: 'res-unlock' }, `${HEROES[r.unlocked].name} rejoint la Compagnie !`) : null,
        h('div', { class: 'res-heroes' }, ...xpRows),
        h(
          'div',
          { class: 'res-btns' },
          h('button', { class: 'btn ghost', 'data-testid': 'rejouer', onclick: onRetry }, r.victory ? 'Rejouer' : 'Réessayer'),
          onReview ? h('button', { class: 'btn ghost', 'data-testid': 'revoir', onclick: onReview }, 'Revoir le combat') : null,
          h('button', { class: 'btn primary', 'data-testid': 'continuer-resultats', onclick: onContinue }, 'Continuer'),
        ),
      ),
    ),
  );
}
