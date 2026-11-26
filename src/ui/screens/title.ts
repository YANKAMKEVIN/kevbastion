import { assetUrl } from '../../render/assets';
import { totalStars } from '../../core/progression';
import { audio } from '../../audio/sfx';
import type { AppApi } from '../api';
import { h } from '../dom';
import { confirmBox } from './modal';

export function titleScreen(root: HTMLElement, app: AppApi): void {
  const d = app.data;
  const started = Object.keys(d.missions).length > 0 || d.battle !== null;
  const btns = h('nav', { class: 'title-btns' });
  const click = (fn: () => void) => () => {
    audio.unlock();
    audio.play('clic');
    fn();
  };
  if (d.battle) btns.append(h('button', { class: 'btn primary big', 'data-testid': 'reprendre', onclick: click(() => app.resumeBattle()) }, 'Reprendre le combat'));
  if (started) btns.append(h('button', { class: `btn ${d.battle ? '' : 'primary'} big`, 'data-testid': 'continuer', onclick: click(() => app.go('carte')) }, 'Continuer la campagne'));
  btns.append(
    h(
      'button',
      {
        class: `btn ${started ? 'ghost' : 'primary'} big`,
        'data-testid': 'nouvelle-partie',
        onclick: click(() => {
          if (!started) return app.newGame();
          confirmBox(root, 'Nouvelle partie', 'Votre progression actuelle sera remplacée. Continuer ?', () => app.newGame());
        }),
      },
      'Nouvelle partie',
    ),
    h('button', { class: 'btn ghost', onclick: click(() => app.openOptions()) }, 'Options'),
  );
  root.append(
    h(
      'section',
      { class: 'screen title-screen', style: `--bg:url('${assetUrl('ui/titre.webp')}')` },
      h('div', { class: 'title-veil' }),
      h(
        'div',
        { class: 'title-content' },
        h('h1', { class: 'logo' }, h('span', { class: 'logo-kev' }, 'Kev'), 'bastion'),
        h('p', { class: 'tagline' }, 'Les Phares de Verdaille'),
        btns,
        started ? h('p', { class: 'title-meta' }, `★ ${totalStars(d)} / 30  ·  ${d.stats.victories} victoires`) : null,
      ),
      h('footer', { class: 'title-foot' }, 'Jeu original de tactique au tour par tour · v1.0'),
    ),
  );
}
