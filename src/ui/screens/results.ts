import type { BattleReport } from '../../core/progression';
import type { Praise } from '../../core/praise';
import { HEROES } from '../../data/units';
import type { MissionDef } from '../../data/missions';
import { audio } from '../../audio/sfx';
import { assetUrl, portraitPath } from '../../render/assets';
import { h, stars } from '../dom';
import { RustFrame } from '../habillage/rouille';

/**
 * Bilan d'un combat. Victoire : titre qui varie, étoiles, phrase sur la performance, butin, héros,
 * puis la prochaine récompense en dernier ; chaque élément arrive 300 ms après le précédent (`--i`).
 * Défaite : courte, elle dit pourquoi et « Réessayer » est le bouton principal.
 * Les boutons sont là tout de suite : la célébration ne bloque jamais la main.
 */
export function resultsScreen(root: HTMLElement, mission: MissionDef, r: BattleReport, p: Praise, onContinue: () => void, onRetry: () => void, onReview?: () => void): void {
  let i = 0;
  const step = (): string => `--i:${i++}`;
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
  const card = h(
    'div',
    { class: 'res-card' },
    h('div', { class: 'res-kicker res-in', style: step() }, `Mission ${mission.index} · ${mission.name}`),
    h('h1', { class: 'res-in', style: step(), 'data-testid': 'titre-bilan' }, p.title),
    r.victory ? h('div', { class: 'res-stars res-in', style: step(), role: 'img', 'aria-label': `${r.stars} étoile${r.stars > 1 ? 's' : ''} sur 3`, html: stars(r.stars) }) : null,
    h('p', { class: 'res-line res-in', style: step(), 'data-testid': 'phrase-bilan' }, p.line),
    h('div', { class: 'res-loot res-in', style: step() }, `◆ +${r.eclats} éclats`, r.firstClear ? h('span', { class: 'res-first' }, 'Première victoire !') : null),
    r.victory ? h('div', { class: 'res-heroes res-in', style: step() }, ...xpRows) : null,
    h('p', { class: `res-next res-in ${r.unlocked ? 'unlock' : ''}`, style: step(), 'data-testid': 'recompense' }, p.next),
    h(
      'div',
      { class: 'res-btns' },
      h('button', { class: `btn ${r.victory ? 'ghost' : 'primary'}`, 'data-testid': 'rejouer', onclick: onRetry }, r.victory ? 'Rejouer' : 'Réessayer'),
      onReview ? h('button', { class: 'btn ghost', 'data-testid': 'revoir', onclick: onReview }, 'Revoir le combat') : null,
      h('button', { class: `btn ${r.victory ? 'primary' : 'ghost'}`, 'data-testid': 'continuer-resultats', onclick: onContinue }, 'Continuer'),
    ),
  );
  const screen = h('section', { class: `screen results ${r.victory ? 'win' : 'lose'}`, 'data-testid': 'resultats' });
  // Défaite : la Rouille a gagné tout le cadre.
  if (!r.victory) new RustFrame(screen, 1);
  screen.append(card);
  root.append(screen);
  // Défaite : le doigt (ou le clavier) est déjà sur « Réessayer ».
  if (!r.victory) card.querySelector<HTMLButtonElement>('[data-testid="rejouer"]')?.focus({ preventScroll: true });
}
