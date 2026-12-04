import { expect, type Page } from '@playwright/test';

export async function freshStart(page: Page): Promise<void> {
  await page.goto('/');
  // Garde-fou machines partagées : on vérifie que la page servie est bien Rempart.
  await expect(page).toHaveTitle(/Rempart/);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('nouvelle-partie')).toBeVisible();
  // L'accueil arrive en douceur (logo, bouton qui rebondit) : on mesure et on touche une fois l'entrée finie.
  await settled(page);
}

/** Position écran du centre d'une case du plateau. */
export async function tileScreen(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([tx, ty]) => {
      const k = (window as unknown as { __KEV__: { app: { battle: { renderer: { worldOf(p: unknown): unknown; camera: { toScreen(p: unknown): { x: number; y: number } } } } } } }).__KEV__;
      const r = k.app.battle.renderer;
      return r.camera.toScreen(r.worldOf({ x: tx, y: ty }));
    },
    [x, y] as const,
  );
}

export async function tap(page: Page, x: number, y: number): Promise<void> {
  const p = await tileScreen(page, x, y);
  // « ontouchstart » n'est plus exposé par Chromium récent même en émulation tactile : on se fie à maxTouchPoints.
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

export function kev<T>(page: Page, fn: string): Promise<T> {
  return page.evaluate((f) => new Function(`return (${f})(window.__KEV__)`)() as T, fn);
}

/** Attend la fin des animations (les touchers pendant une animation sont ignorés, comme en jeu). */
export async function idle(page: Page): Promise<void> {
  await expect.poll(() => kev<string>(page, '(k) => k.app.battle.mode')).not.toBe('busy');
}

/**
 * Nouvelle partie d'un nouveau joueur : « Tenir le rempart » lance directement la mission 1 (qui sert de tutoriel),
 * on passe le dialogue d'introduction et le combat attend le premier geste (main fantôme).
 */
export async function firstBattle(page: Page, opts: { touch?: boolean } = {}): Promise<void> {
  await freshStart(page);
  const act = (id: string) => (opts.touch ? page.getByTestId(id).tap() : page.getByTestId(id).click());
  await act('nouvelle-partie');
  await expect(page.getByTestId('dialogue')).toBeVisible();
  await act('passer');
  await expect(page.getByTestId('dialogue')).toHaveCount(0);
  await idle(page);
}

/** Carte de l'archipel (un nouveau joueur n'y passe plus avant son premier combat). */
export async function openMap(page: Page): Promise<void> {
  await kev(page, '(k) => k.app.go("carte")');
  await expect(page.getByTestId('lancer')).toBeVisible();
}

/** Attend la fin des animations d'entrée (tiroirs, fenêtres, éléments en file) ; les boucles infinies sont ignorées. */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getTiming().iterations ?? 1) === Infinity),
  );
}
