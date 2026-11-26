/** Icônes vectorielles des compétences (traits épais, lisibles en petit). */
const P: Record<string, string> = {
  epee: '<path d="M14 50 L44 20 M40 14 L50 24 M18 40 L24 46 M12 52 l4 -4"/>',
  bouclier: '<path d="M32 10 L50 18 V32 C50 44 41 51 32 54 C23 51 14 44 14 32 V18 Z"/><path d="M32 22 V42 M24 32 H40"/>',
  cri: '<path d="M14 26 H22 L34 16 V48 L22 38 H14 Z"/><path d="M42 22 C47 27 47 37 42 42 M48 16 C57 25 57 39 48 48"/>',
  arc: '<path d="M18 10 C46 18 46 46 18 54"/><path d="M18 10 V54 M18 32 H52 M46 26 L52 32 L46 38"/>',
  fleche: '<path d="M10 32 H50 M42 22 L54 32 L42 42 M10 26 L16 32 L10 38"/>',
  pluie: '<path d="M18 12 L14 26 M32 10 L28 24 M46 12 L42 26 M22 34 L18 48 M38 34 L34 48"/><path d="M12 54 H52"/>',
  goutte: '<path d="M32 10 C42 24 48 32 48 40 A16 16 0 0 1 16 40 C16 32 22 24 32 10 Z"/><path d="M26 42 A6 6 0 0 0 32 48"/>',
  vague: '<path d="M8 40 C16 24 28 24 32 34 C36 44 48 44 56 28"/><path d="M8 50 C18 42 28 46 34 50 C40 54 50 52 56 44"/>',
  geyser: '<path d="M32 54 V24 M24 30 C24 18 40 18 40 30 M18 20 L22 26 M46 20 L42 26 M32 10 V16"/><path d="M14 54 H50"/>',
  baton: '<path d="M16 52 L46 14"/><circle cx="48" cy="12" r="5"/>',
  feuille: '<path d="M14 50 C14 24 30 12 52 12 C52 34 40 50 14 50 Z"/><path d="M14 50 L38 26"/>',
  lanterne: '<path d="M24 20 H40 L44 46 H20 Z"/><path d="M28 20 V14 H36 V20 M22 52 H42"/><path d="M32 28 C36 33 36 38 32 40 C28 38 28 33 32 28 Z"/>',
  lames: '<path d="M12 50 L40 14 M24 52 L52 16 M36 18 L44 26 M48 20 L56 28"/>',
  tourbillon: '<path d="M32 32 m-4 0 a4 4 0 1 1 8 0 a10 10 0 1 1 -20 0 a16 16 0 1 1 32 0 a22 22 0 0 1 -22 22"/>',
  dague: '<path d="M14 50 L40 24 L48 16 L50 14 L48 22 L44 28 L18 54 Z"/><path d="M34 22 L42 30"/>',
  poing: '<path d="M18 30 V22 a5 5 0 0 1 10 0 V30 V18 a5 5 0 0 1 10 0 V30 V22 a5 5 0 0 1 10 0 V38 C48 48 40 54 32 54 C24 54 18 48 18 40 Z"/>',
  flamme: '<path d="M32 54 C20 54 16 44 20 36 C24 28 30 26 30 14 C40 22 46 32 44 42 C44 36 40 34 38 32 C40 42 36 54 32 54 Z"/>',
  croc: '<path d="M12 18 H52 L46 30 L40 22 L34 34 L28 22 L22 30 Z"/><path d="M14 44 H50"/>',
  marteau: '<path d="M20 12 H44 V26 H20 Z M32 26 V54"/>',
  essaim: '<circle cx="22" cy="24" r="6"/><circle cx="42" cy="22" r="6"/><circle cx="32" cy="42" r="6"/>',
  attendre: '<circle cx="32" cy="32" r="20"/><path d="M32 20 V32 L40 38"/>',
  annuler: '<path d="M22 22 L12 32 L22 42 M12 32 H40 A12 12 0 0 1 40 56"/>',
  fin: '<path d="M18 14 L46 32 L18 50 Z"/>',
  menu: '<path d="M14 20 H50 M14 32 H50 M14 44 H50"/>',
  vitesse: '<path d="M12 18 L30 32 L12 46 Z M32 18 L50 32 L32 46 Z"/>',
  info: '<circle cx="32" cy="32" r="20"/><path d="M32 30 V44 M32 22 V23"/>',
};

export function icon(name: string, size = 28): string {
  const body = P[name] ?? P.info ?? '';
  return `<svg class="ico" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
