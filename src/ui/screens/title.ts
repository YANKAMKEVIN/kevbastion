import { cssAssetUrl } from '../../render/assets';
import { totalStars } from '../../core/progression';
import { titleMenu, type TitleEntry } from '../../core/title-menu';
import { VERSION } from '../../native/version';
import { audio } from '../../audio/sfx';
import type { AppApi } from '../api';
import { h } from '../dom';
import { oriflamme } from '../habillage/banniere';
import { ecu } from '../habillage/ecu';
import { RustFrame } from '../habillage/rouille';
import { confirmBox } from './modal';

/** Ce que la Rouille a déjà pris du cadre à l'accueil : elle est là, aux coins, et elle respire. */
const ROUILLE_ACCUEIL = 0.35;

/**
 * Accueil : une tenture de lin pendue à sa hampe devant l'illustration. Dessus, l'écu de la Compagnie et le
 * titre brodé, puis une seule grande oriflamme sous le pouce (centrée à 75 % de la hauteur) : « Tenir le
 * rempart » la première fois, ensuite « Reprendre le combat » ou « Mission N ». Le reste passe en fanions.
 */
export function titleScreen(root: HTMLElement, app: AppApi): void {
  const d = app.data;
  const menu = titleMenu(d);
  const run = (e: TitleEntry) => (): void => {
    audio.unlock();
    audio.play('clic');
    if (e.action === 'options') return app.openOptions();
    if (e.action === 'carte') return app.go('carte');
    if (e.action === 'reprendre') return app.resumeBattle();
    if (!e.confirm) return app.newGame();
    confirmBox(root, 'Nouvelle partie', 'Votre progression actuelle sera remplacée. Continuer ?', () => app.newGame());
  };
  const more = h('nav', { class: 'title-more', 'aria-label': 'Autres entrées' }, ...menu.more.map((e) => oriflamme(e, 'fanion', run(e))));
  const screen = h('section', { class: 'screen title-screen', style: `--bg:${cssAssetUrl('ui/titre.webp')}` }, h('div', { class: 'title-veil' }));
  // Sous la tenture : la Rouille ronge le cadre de l'écran, pas le menu.
  new RustFrame(screen, ROUILLE_ACCUEIL).el.classList.add('respire');
  screen.append(
    h(
      'div',
      { class: 'tenture' },
      h('div', { class: 'tenture-hampe', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'tenture-toile' },
        h(
          'div',
          { class: 'title-head' },
          h('div', { class: 'title-ecu', html: ecu('compagnie', 60) }),
          h('h1', { class: 'logo' }, 'Rempart'),
          h('p', { class: 'tagline' }, 'Les Phares de Verdaille'),
          menu.started ? h('p', { class: 'title-meta' }, `★ ${totalStars(d)} / 30  ·  ${d.stats.victories} victoire${d.stats.victories > 1 ? 's' : ''}`) : null,
        ),
        h('div', { class: 'title-actions' }, h('div', { class: 'title-main' }, oriflamme(menu.main, 'grande', run(menu.main))), more),
      ),
    ),
    h('footer', { class: 'title-foot' }, `Jeu original de tactique au tour par tour · v${VERSION}`),
  );
  root.append(screen);
}
