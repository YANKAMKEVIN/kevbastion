import type { Settings } from '../../core/progression';
import { audio } from '../../audio/sfx';
import { h } from '../dom';
import { confirmBox, modal } from './modal';

export function optionsModal(root: HTMLElement, s: Settings, onChange: () => void, onReset: () => void, onClose?: () => void): void {
  const slider = (label: string, value: number, set: (v: number) => void) =>
    h(
      'label',
      { class: 'opt' },
      h('span', {}, label),
      h('input', {
        type: 'range', min: 0, max: 100, value: Math.round(value * 100),
        oninput: (e: Event) => {
          set(Number((e.target as HTMLInputElement).value) / 100);
          onChange();
        },
      }),
    );
  const select = <T extends string | number>(label: string, value: T, opts: [T, string][], set: (v: T) => void) => {
    const sel = h('select', {
      onchange: (e: Event) => {
        const raw = (e.target as HTMLSelectElement).value;
        const found = opts.find(([v]) => String(v) === raw);
        if (found) set(found[0]);
        onChange();
      },
    });
    for (const [v, t] of opts) sel.append(h('option', { value: String(v), selected: v === value }, t));
    return h('label', { class: 'opt' }, h('span', {}, label), sel);
  };
  const body = h(
    'div',
    { class: 'options' },
    slider('Effets sonores', s.volume, (v) => {
      s.volume = v;
      audio.setVolumes(s.volume, s.music);
      audio.play('clic');
    }),
    slider('Musique', s.music, (v) => {
      s.music = v;
      audio.setVolumes(s.volume, s.music);
    }),
    select('Vitesse des animations', s.speed, [[1, 'Normale'], [2, 'Rapide'], [3, 'Très rapide']], (v) => (s.speed = v)),
    select('Difficulté', s.difficulty, [['facile', 'Facile'], ['normal', 'Normale'], ['difficile', 'Difficile']], (v) => (s.difficulty = v)),
    select('Quadrillage', s.showGrid ? 'oui' : 'non', [['oui', 'Affiché'], ['non', 'Masqué']], (v) => (s.showGrid = v === 'oui')),
    h('p', { class: 'opt-note' }, 'La difficulté s’applique au prochain combat. Progression sauvegardée automatiquement sur cet appareil.'),
    h(
      'button',
      {
        class: 'btn danger small',
        onclick: () => confirmBox(root, 'Effacer la sauvegarde', 'Toute la progression sera perdue définitivement.', onReset),
      },
      'Effacer la sauvegarde',
    ),
  );
  modal(root, 'Options', body, [{ label: 'Fermer', cls: 'primary', testid: 'fermer-options', fn: () => onClose?.() }]);
}
