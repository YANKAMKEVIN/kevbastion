import { cssAssetUrl } from '../../render/assets';
import { isMissionUnlocked, totalStars, type CampaignData } from '../../core/progression';
import { MISSIONS } from '../../data/missions';
import { VERSION } from '../../native/version';
import { audio } from '../../audio/sfx';
import type { AppApi } from '../api';
import { h } from '../dom';
import { confirmBox } from './modal';

/**
 * Accueil à un seul gros bouton, sous le pouce (centré à 75 % de la hauteur) : « Jouer » la première fois,
 * puis « Reprendre le combat » ou « Mission N ». Le reste (nouvelle partie, options) passe en boutons discrets.
 */
export function titleScreen(root: HTMLElement, app: AppApi): void {
  const d = app.data;
  const started = Object.keys(d.missions).length > 0 || d.battle !== null;
  const click = (fn: () => void) => () => {
    audio.unlock();
    audio.play('clic');
    fn();
  };
  const newGame = h(
    'button',
    {
      class: started ? 'btn ghost small' : 'btn primary big title-go',
      'data-testid': 'nouvelle-partie',
      onclick: click(() => {
        if (!started) return app.newGame();
        confirmBox(root, 'Nouvelle partie', 'Votre progression actuelle sera remplacée. Continuer ?', () => app.newGame());
      }),
    },
    started ? 'Nouvelle partie' : 'Jouer',
  );
  const next = nextMissionIndex(d);
  const main = !started
    ? newGame
    : d.battle
      ? h('button', { class: 'btn primary big title-go', 'data-testid': 'reprendre', onclick: click(() => app.resumeBattle()) }, 'Reprendre le combat')
      : h('button', { class: 'btn primary big title-go', 'data-testid': 'continuer', 'aria-label': `Continuer la campagne : mission ${next}`, onclick: click(() => app.go('carte')) }, `Mission ${next}`);
  const more = h('nav', { class: 'title-more' });
  // Un combat en cours n'empêche pas de revenir à la carte.
  if (started && d.battle) more.append(h('button', { class: 'btn ghost small', 'data-testid': 'continuer', onclick: click(() => app.go('carte')) }, 'Carte'));
  if (started) more.append(newGame);
  more.append(h('button', { class: 'btn ghost small', onclick: click(() => app.openOptions()) }, 'Options'));
  root.append(
    h(
      'section',
      { class: 'screen title-screen', style: `--bg:${cssAssetUrl('ui/titre.webp')}` },
      h('div', { class: 'title-veil' }),
      h(
        'div',
        { class: 'title-head' },
        h('h1', { class: 'logo' }, 'Rempart'),
        h('p', { class: 'tagline' }, 'Les Phares de Verdaille'),
        started ? h('p', { class: 'title-meta' }, `★ ${totalStars(d)} / 30  ·  ${d.stats.victories} victoire${d.stats.victories > 1 ? 's' : ''}`) : null,
      ),
      h('div', { class: 'title-main' }, main),
      more,
      h('footer', { class: 'title-foot' }, `Jeu original de tactique au tour par tour · v${VERSION}`),
    ),
  );
}

/** Numéro de la première mission ouverte et pas encore gagnée (la dernière si tout est gagné). */
export function nextMissionIndex(d: CampaignData): number {
  const open = MISSIONS.filter((m) => isMissionUnlocked(d, m));
  return (open.find((m) => !d.missions[m.id]?.completed) ?? open[open.length - 1] ?? MISSIONS[0])?.index ?? 1;
}
