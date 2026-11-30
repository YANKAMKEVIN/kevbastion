const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

/** Éléments atteignables au clavier dans un conteneur, dans l'ordre du document. */
export function focusables(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
}

/**
 * Garde le focus clavier dans une fenêtre (Tab et Maj+Tab bouclent), appelle `onEscape` sur Échap
 * et empêche les touches d'atteindre le jeu derrière. Rend une fonction qui libère le piège
 * et redonne le focus à l'élément actif avant l'ouverture.
 */
export function trapFocus(container: HTMLElement, initial: HTMLElement | null, onEscape?: () => void, onOtherKey?: (e: KeyboardEvent) => void): () => void {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const onKey = (e: KeyboardEvent): void => {
    // Fenêtre retirée sans passer par sa fermeture (changement d'écran) : on se désabonne.
    if (!container.isConnected) return document.removeEventListener('keydown', onKey, true);
    // Seule la fenêtre du dessus réagit ; écoute au niveau du document pour couvrir un focus perdu (clic sur le fond).
    if (topOverlay() !== container) return;
    e.stopPropagation();
    if (e.key === 'Escape' && onEscape) {
      e.preventDefault();
      onEscape();
      return;
    }
    if (e.key !== 'Tab') return onOtherKey?.(e);
    const list = focusables(container);
    const first = list[0];
    const last = list[list.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !container.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !container.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey, true);
  (initial ?? focusables(container)[0] ?? container).focus({ preventScroll: true });
  return () => {
    document.removeEventListener('keydown', onKey, true);
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  };
}

const OVERLAY = '.modal-wrap, .dialogue';

export function topOverlay(): Element | undefined {
  const all = document.querySelectorAll(OVERLAY);
  return all[all.length - 1];
}

/** Une fenêtre (modale, dialogue, tutoriel) est-elle ouverte par-dessus le jeu ? */
export function overlayOpen(doc: Document = document): boolean {
  return doc.querySelector(OVERLAY) !== null;
}
