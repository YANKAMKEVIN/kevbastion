import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../../src/styles/', import.meta.url);

/** Noms des feuilles de style de l'habillage (src/styles/*.css). */
export const STYLE_FILES: string[] = readdirSync(DIR).filter((f) => f.endsWith('.css')).sort();

/** Toutes les feuilles de style du jeu, bout à bout. */
export const CSS: string = STYLE_FILES.map((f) => readFileSync(new URL(f, DIR), 'utf8')).join('\n');

/** Règle CSS d'un sélecteur (texte brut, première occurrence). */
export function rule(sel: string): string {
  // En début de ligne : « .star » ne doit pas trouver « .res-stars .star ».
  const at = `\n${sel} {`;
  const i = `\n${CSS}`.indexOf(at);
  if (i < 0) throw new Error(`Règle introuvable : ${sel}`);
  return CSS.slice(i, CSS.indexOf('}', i));
}

/** Valeur d'une couleur nommée (`--nom: #RRGGBB`). */
export function tokenHex(name: string): string {
  const m = new RegExp(`--${name}: (#[0-9A-Fa-f]{6})`).exec(CSS);
  if (!m?.[1]) throw new Error(`Couleur introuvable : --${name}`);
  return m[1];
}
