/** Chargement des images (webp générées pour le jeu), avec repli si une image manque. */
export const SPRITES = ['brune', 'isko', 'maelle', 'tobias', 'sacha'] as const;
export const FOES = ['rouillard', 'arbaletrier', 'chaudron', 'sentinelle', 'essaim', 'colosse'] as const;
export const PROPS = ['arbre', 'pin', 'rocher', 'pilier', 'caisse', 'cristal', 'brasero', 'tuyau', 'phare'] as const;
export const BIOMES = ['foret', 'cote', 'marais', 'forge', 'citadelle'] as const;

const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();

export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}assets/${path}`;
}

/** URL absolue pour un `url()` CSS passé par variable (sinon résolue depuis la feuille de style). */
export function cssAssetUrl(path: string): string {
  return `url('${new URL(assetUrl(path), document.baseURI).href}')`;
}

export function loadImage(path: string): Promise<HTMLImageElement | null> {
  const hit = cache.get(path);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(path);
  if (p) return p;
  const prom = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      cache.set(path, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = assetUrl(path);
  });
  pending.set(path, prom);
  return prom;
}

export function getImage(path: string): HTMLImageElement | null {
  return cache.get(path) ?? null;
}

export function unitImagePath(kind: string): string {
  return (SPRITES as readonly string[]).includes(kind) ? `sprites/${kind}.webp` : `ennemis/${kind}.webp`;
}

export function portraitPath(kind: string): string {
  return `portraits/${kind}.webp`;
}

/** Préchargement initial avec progression (0..1). */
export async function preloadCore(onProgress: (p: number) => void): Promise<void> {
  const list = [
    'ui/titre.webp',
    'ui/carte.webp',
    ...SPRITES.map((s) => `sprites/${s}.webp`),
    ...SPRITES.map((s) => `portraits/${s}.webp`),
    ...FOES.map((s) => `ennemis/${s}.webp`),
    ...PROPS.map((s) => `deco/${s}.webp`),
  ];
  let done = 0;
  await Promise.all(
    list.map((p) =>
      loadImage(p).then(() => {
        done++;
        onProgress(done / list.length);
      }),
    ),
  );
}
