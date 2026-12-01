/**
 * Couleurs qui portent une règle sur le plateau. Chacune a aussi une forme qui la distingue
 * (anneau plein ou en tirets, case pleine ou resserrée, trait fin ou épais), et deux couleurs d'une même
 * paire gardent un écart ΔE d'au moins 10 pour les trois daltonismes (tests/palette.test.ts).
 */
export const RULE = {
  /** Anneau au sol : héros (plein), Rouille (en tirets). */
  ringHero: '#F2B544',
  ringFoe: '#B04BFF',
  /** Cases où le héros peut aller. */
  moveFill: 'rgba(46,170,160,0.34)',
  moveStroke: 'rgba(140,240,226,0.85)',
  /** Zone que la Rouille peut frapper (trait fin). */
  rangeFill: 'rgba(184,64,47,0.22)',
  rangeStroke: 'rgba(255,138,107,0.55)',
  /** Cibles possibles (case resserrée, trait épais, qui respire). */
  targetStroke: '#FF8A6B',
  /** Zone d'effet de la compétence. */
  areaStroke: '#FFE3A3',
  /** Barres de vie : héros, héros en danger, Rouille. */
  hpHero: '#7CD66B',
  hpLow: '#FF7A59',
  hpFoe: '#C266FF',
} as const;

/** Tirets de l'anneau de la Rouille (réutilisé à chaque image). */
export const FOE_DASH: readonly number[] = [9, 6];
export const NO_DASH: readonly number[] = [];
