import type { TitleEntry } from '../../core/title-menu';
import { h } from '../dom';

/**
 * Oriflamme : le bouton du jeu. Une étoffe tenue par sa hampe (à gauche) et terminée par une queue fendue ;
 * la forme vient de la feuille de style (`.btn`), le bouton reste un vrai `<button>` rectangulaire pour le
 * toucher et le contour de focus. `fanion` : la petite bannière verticale à pointe, pour les entrées discrètes.
 */
export function oriflamme(entry: Pick<TitleEntry, 'label' | 'testid' | 'aria'>, kind: 'grande' | 'fanion', onclick: () => void): HTMLButtonElement {
  return h(
    'button',
    {
      class: kind === 'grande' ? 'btn primary big title-go' : 'btn ghost small fanion',
      'data-testid': entry.testid,
      'aria-label': entry.aria,
      onclick,
    },
    entry.label,
  );
}
