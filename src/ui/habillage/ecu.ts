import type { MissionDef } from '../../data/missions';

/** Armes d'un écu : champ (fond), meuble (figure) et son émail ; les îles gagnées par la Rouille portent ses couleurs. */
export type Blason = 'compagnie' | MissionDef['biome'];

interface Armes {
  nom: string;
  champ: string;
  email: string;
  /** Bande du haut (le « chef »), d'une autre couleur que le champ. */
  chef: string;
  meuble: string;
}

const LIN = '#E7DEC8';
const VERT = '#36503F';
const ROUILLE = '#8A3B1C';
const BRUN = '#2A2620';

/** Figures brodées, tracées dans un carré de 64 (même trait épais que les icônes des compétences). */
const MEUBLES = {
  lanterne: '<path d="M24 22H40L44 46H20Z"/><path d="M28 22V15H36V22M22 52H42"/><path d="M32 29C36 34 36 39 32 41C28 39 28 34 32 29Z"/>',
  feuille: '<path d="M14 50C14 24 30 12 52 12C52 34 40 50 14 50Z"/><path d="M14 50L38 26"/>',
  vague: '<path d="M8 30C16 14 28 14 32 24C36 34 48 34 56 18"/><path d="M8 46C18 38 28 42 34 46C40 50 50 48 56 40"/>',
  roseau: '<path d="M22 54V20M32 54V12M42 54V24"/><path d="M19 20h6v12h-6zM29 12h6v14h-6zM39 24h6v10h-6z"/>',
  marteau: '<path d="M18 12H46V26H18ZM32 26V54"/>',
  tour: '<path d="M20 54V24H16V12H24V18H29V12H35V18H40V12H48V24H44V54Z"/><path d="M28 54V44a4 4 0 0 1 8 0V54"/>',
} as const;

export const ARMES: Record<Blason, Armes> = {
  compagnie: { nom: 'Compagnie de la Lanterne', champ: VERT, email: LIN, chef: LIN, meuble: MEUBLES.lanterne },
  foret: { nom: 'Forêt dorée', champ: VERT, email: LIN, chef: LIN, meuble: MEUBLES.feuille },
  cote: { nom: 'Côte des falaises', champ: LIN, email: VERT, chef: VERT, meuble: MEUBLES.vague },
  marais: { nom: 'Marais des brumes', champ: VERT, email: LIN, chef: BRUN, meuble: MEUBLES.roseau },
  forge: { nom: 'Forges corrodées', champ: ROUILLE, email: LIN, chef: BRUN, meuble: MEUBLES.marteau },
  citadelle: { nom: 'Citadelle de cuivre', champ: BRUN, email: LIN, chef: ROUILLE, meuble: MEUBLES.tour },
};

const CONTOUR = 'M4 4H60V38C60 54 47 64 32 70C17 64 4 54 4 38Z';

/**
 * Écu héraldique brodé (SVG, 64 × 74) : contour brun, champ, chef, meuble au fil, couture en pointillés.
 * Décoratif par défaut ; avec `label`, il est annoncé comme une image.
 */
export function ecu(blason: Blason, size = 56, label?: string): string {
  const a = ARMES[blason];
  const aria = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return (
    `<svg class="ecu" viewBox="0 0 64 74" width="${size}" height="${Math.round((size * 74) / 64)}" ${aria} focusable="false">` +
    `<path d="${CONTOUR}" fill="${a.champ}" stroke="${BRUN}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M6 6H58V17H6Z" fill="${a.chef}"/>` +
    `<path d="M9 21H55V38C55 51 44 59 32 64.5C20 59 9 51 9 38Z" fill="none" stroke="${a.email}" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 3"/>` +
    `<g transform="translate(14.5 20) scale(.55)" fill="none" stroke="${a.email}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">${a.meuble}</g>` +
    '</svg>'
  );
}
