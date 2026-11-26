import type { DialogueLine } from '../../data/missions';
import { HEROES } from '../../data/units';
import { audio } from '../../audio/sfx';
import { assetUrl, portraitPath } from '../../render/assets';
import { h } from '../dom';

const NAMES: Record<string, string> = { narrateur: 'Récit', colosse: 'Colosse de Rouille' };

/** Dialogue illustré : toucher pour avancer, « Passer » pour tout sauter. */
export function playDialogue(root: HTMLElement, lines: DialogueLine[], title?: string): Promise<void> {
  return new Promise((resolve) => {
    if (lines.length === 0) return resolve();
    let i = 0;
    const portrait = h('img', { class: 'dlg-portrait', alt: '' });
    const name = h('div', { class: 'dlg-name' });
    const text = h('p', { class: 'dlg-text' });
    const box = h('div', { class: 'dlg-box' }, name, text, h('div', { class: 'dlg-next' }, 'Toucher pour continuer ▸'));
    const finish = () => {
      wrap.remove();
      resolve();
    };
    const skip = h('button', { class: 'btn ghost small dlg-skip', 'data-testid': 'passer', onclick: (e: Event) => (e.stopPropagation(), finish()) }, 'Passer');
    const wrap = h(
      'div',
      { class: 'dialogue', 'data-testid': 'dialogue', onclick: () => next() },
      title ? h('div', { class: 'dlg-title' }, title) : null,
      skip,
      h('div', { class: 'dlg-row' }, portrait, box),
    );
    const show = () => {
      const l = lines[i] as DialogueLine;
      const narr = l.who === 'narrateur';
      wrap.classList.toggle('narr', narr);
      portrait.style.display = narr ? 'none' : '';
      if (!narr) portrait.src = assetUrl(portraitPath(l.who));
      name.textContent = NAMES[l.who] ?? HEROES[l.who as keyof typeof HEROES]?.name ?? l.who;
      text.textContent = l.text;
      box.classList.remove('in');
      void box.offsetWidth;
      box.classList.add('in');
    };
    const next = () => {
      audio.play('clic');
      i++;
      if (i >= lines.length) finish();
      else show();
    };
    root.append(wrap);
    show();
  });
}

export function tutorial(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const tips: [string, string][] = [
      ['Sélectionner', 'Touchez un héros : les cases turquoise montrent où il peut aller.'],
      ['Agir', 'Choisissez une compétence puis une cible orange. Un aperçu exact des dégâts s’affiche : confirmez.'],
      ['Tactique', 'La hauteur donne +15 % de dégâts, encercler un ennemi aussi. La forêt protège.'],
      ['Menaces', 'Touchez un ennemi pour voir toute la zone qu’il peut frapper au prochain tour.'],
      ['Caméra', 'Glissez pour déplacer la vue, pincez ou utilisez la molette pour zoomer.'],
    ];
    const wrap = h(
      'div',
      { class: 'modal-wrap' },
      h(
        'div',
        { class: 'modal tuto' },
        h('h2', {}, 'Bienvenue dans la Compagnie'),
        h('ol', { class: 'tuto-list' }, ...tips.map(([t, d]) => h('li', {}, h('b', {}, t), d))),
        h('div', { class: 'modal-btns' }, h('button', { class: 'btn primary', 'data-testid': 'tuto-ok', onclick: () => (wrap.remove(), resolve()) }, 'À l’assaut !')),
      ),
    );
    root.append(wrap);
  });
}
