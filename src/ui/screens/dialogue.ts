import type { DialogueLine } from '../../data/missions';
import { HEROES } from '../../data/units';
import { audio } from '../../audio/sfx';
import { assetUrl, portraitPath } from '../../render/assets';
import { h } from '../dom';
import { trapFocus } from '../focus';

const NAMES: Record<string, string> = { narrateur: 'Récit', colosse: 'Colosse de Rouille' };

/** Dialogue illustré : toucher (ou Entrée / Espace) pour avancer, « Passer » (ou Échap) pour tout sauter. */
export function playDialogue(root: HTMLElement, lines: DialogueLine[], title?: string): Promise<void> {
  return new Promise((resolve) => {
    if (lines.length === 0) return resolve();
    let i = 0;
    const portrait = h('img', { class: 'dlg-portrait', alt: '' });
    const name = h('div', { class: 'dlg-name' });
    const text = h('p', { class: 'dlg-text' });
    const box = h('div', { class: 'dlg-box', 'aria-live': 'polite' }, name, text, h('div', { class: 'dlg-next' }, 'Toucher pour continuer ▸'));
    let release = (): void => undefined;
    const finish = () => {
      release();
      wrap.remove();
      resolve();
    };
    const skip = h('button', { class: 'btn ghost small dlg-skip', 'data-testid': 'passer', onclick: (e: Event) => (e.stopPropagation(), finish()) }, 'Passer');
    const wrap = h(
      'div',
      { class: 'dialogue', 'data-testid': 'dialogue', role: 'dialog', 'aria-modal': 'true', 'aria-label': title ?? 'Dialogue', tabindex: -1, onclick: () => next() },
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
    release = trapFocus(wrap, wrap, finish, (e) => {
      // Entrée / Espace sur le bouton « Passer » : laisser le bouton agir.
      if ((e.key === 'Enter' || e.key === ' ') && e.target !== skip) {
        e.preventDefault();
        next();
      }
    });
  });
}

/** Conseils de la Compagnie (menu de pause) : les règles en une ligne chacune, et les touches sur ordinateur. */
export function tutorial(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const tips: [string, string][] = [
      ['Sélectionner', 'Touchez un héros : les cases turquoise montrent où il peut aller.'],
      ['Agir', 'Choisissez une compétence puis une cible orange. Un aperçu exact des dégâts s’affiche : confirmez.'],
      ['Tactique', 'La hauteur donne +15 % de dégâts, encercler un ennemi aussi. La forêt protège.'],
      ['Menaces', 'Touchez un ennemi pour voir toute la zone qu’il peut frapper au prochain tour.'],
      ['Caméra', 'Glissez pour déplacer la vue, pincez ou utilisez la molette pour zoomer.'],
    ];
    // Raccourcis montrés seulement sans écran tactile (ordinateur) : inutiles au doigt.
    // (maxTouchPoints plutôt que les requêtes média « hover / pointer », qui varient selon les environnements.)
    if (navigator.maxTouchPoints === 0)
      tips.push(['Clavier', 'Flèches pour le curseur et Entrée pour agir sur sa case, 1 à 3 compétences, Espace attendre, F finir le tour, Tab héros suivant, Z annuler le déplacement, Échap annuler ou ouvrir le menu.']);
    let release = (): void => undefined;
    const ok = h('button', { class: 'btn primary', 'data-testid': 'tuto-ok', onclick: () => (release(), wrap.remove(), resolve()) }, 'Compris');
    const wrap = h(
      'div',
      { class: 'modal-wrap' },
      h(
        'div',
        { class: 'modal tuto', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Conseils de la Compagnie' },
        h('h2', {}, 'Conseils de la Compagnie'),
        h('ol', { class: 'tuto-list' }, ...tips.map(([t, d]) => h('li', {}, h('b', {}, t), d))),
        h('div', { class: 'modal-btns' }, ok),
      ),
    );
    root.append(wrap);
    release = trapFocus(wrap, ok, () => ok.click());
  });
}
