import { expect, test, type Page } from '@playwright/test';
import { freshStart, kev } from './helpers';

/**
 * Captures de référence des écrans (bureau 1280×720 et Pixel 7), comparées à chaque CI.
 * Le plateau de combat (canevas animé, plein écran) est caché : on compare l'interface par-dessus.
 * Régénérer après un changement visuel voulu : `npm run e2e -- visual --update-snapshots`, puis relire les images.
 */

async function settle(page: Page): Promise<void> {
  // Souris hors de l'interface (aucun survol), polices et images chargées, puis deux images d'affichage.
  await page.mouse.move(0, 0);
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))))));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

async function shot(page: Page, name: string): Promise<void> {
  await settle(page);
  const board = page.getByTestId('plateau');
  const hide = (v: string) => page.evaluate((vis) => document.querySelectorAll<HTMLElement>('canvas.board').forEach((c) => (c.style.visibility = vis)), v);
  if (await board.count()) await hide('hidden');
  await expect(page).toHaveScreenshot(`${name}.png`);
  if (await board.count()) await hide('');
}

async function battle(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByTestId('nouvelle-partie').click();
  await page.getByTestId('lancer').click();
  await expect(page.getByTestId('dialogue')).toBeVisible();
}

test.describe('captures de référence', () => {
  test('titre, carte, campement et options', async ({ page }) => {
    await freshStart(page);
    await shot(page, 'titre');
    await page.getByRole('button', { name: 'Options' }).click();
    await expect(page.locator('.modal h2')).toHaveText('Options');
    await shot(page, 'options');
    await page.getByTestId('fermer-options').click();
    await page.getByTestId('nouvelle-partie').click();
    await expect(page.getByTestId('lancer')).toBeVisible();
    await shot(page, 'carte');
    await page.getByTestId('escouade').click();
    await expect(page.locator('.camp-screen')).toBeVisible();
    await shot(page, 'campement');
  });

  test('dialogue, tutoriel, combat et pause', async ({ page }) => {
    await battle(page);
    await shot(page, 'dialogue');
    await page.getByTestId('passer').click();
    await expect(page.getByTestId('tuto-ok')).toBeVisible();
    // Le tutoriel diffère selon l'appareil (raccourcis clavier seulement avec une souris).
    await shot(page, 'tutoriel');
    await page.getByTestId('tuto-ok').click();
    await expect(page.locator('.banner')).not.toHaveClass(/show/);
    await shot(page, 'combat');
    await page.getByTestId('menu').click();
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    await shot(page, 'pause');
  });

  test('bilan de victoire', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('nouvelle-partie').click();
    await kev(page, '(k) => k.setAutoplay(true, 14)');
    await page.getByTestId('lancer').click();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    await shot(page, 'bilan');
  });
});
