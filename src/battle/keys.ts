/** Raccourcis clavier (bureau) : 1-3 compétences, Espace attendre, Entrée confirmer / fin du tour, Échap annuler (ou ouvrir le menu de pause s'il n'y a rien à annuler), Z annuler le déplacement, Tab héros suivant. */
export type KeyCommand =
  | { type: 'skill'; slot: number }
  | { type: 'cancel' }
  | { type: 'wait' }
  | { type: 'enter' }
  | { type: 'undo' }
  | { type: 'next' };

export function keyCommand(key: string): KeyCommand | null {
  if (key === '1' || key === '2' || key === '3') return { type: 'skill', slot: Number(key) - 1 };
  if (key === 'Escape') return { type: 'cancel' };
  if (key === ' ') return { type: 'wait' };
  if (key === 'Enter') return { type: 'enter' };
  if (key.toLowerCase() === 'z') return { type: 'undo' };
  if (key === 'Tab') return { type: 'next' };
  return null;
}

/** Héros suivant dans la liste de ceux qui peuvent encore agir (boucle). */
export function nextReady<T extends { id: string }>(ready: readonly T[], current: string | null): T | undefined {
  const i = ready.findIndex((x) => x.id === current);
  return ready[(i + 1) % Math.max(1, ready.length)];
}

/** Une touche est-elle pour le plateau, ou pour le contrôle qui a le focus (champ, bouton activé par Entrée / Espace) ? */
export function keyForBoard(e: Pick<KeyboardEvent, 'key' | 'target' | 'altKey' | 'ctrlKey' | 'metaKey'>): boolean {
  if (e.altKey || e.ctrlKey || e.metaKey) return false;
  const t = e.target as { tagName?: string } | null;
  const tag = t?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return false;
  if (tag === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return false;
  return true;
}
