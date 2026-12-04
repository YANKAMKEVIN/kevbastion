import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev, openMap, settled, tap } from './helpers';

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
  // Animations d'entrée terminées (fenêtres, bouton de l'accueil, éléments du bilan en file).
  await settled(page);
  const board = page.getByTestId('plateau');
  const hide = (v: string) => page.evaluate((vis) => document.querySelectorAll<HTMLElement>('canvas.board').forEach((c) => (c.style.visibility = vis)), v);
  if (await board.count()) await hide('hidden');
  await expect(page).toHaveScreenshot(`${name}.png`);
  if (await board.count()) await hide('');
}

async function battle(page: Page): Promise<void> {
  await freshStart(page);
  // « Tenir le rempart » lance directement la mission 1, qui s'ouvre sur son dialogue.
  await page.getByTestId('nouvelle-partie').click();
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
    await openMap(page);
    await shot(page, 'carte');
    await page.getByTestId('escouade').click();
    await expect(page.locator('.camp-screen')).toBeVisible();
    await shot(page, 'campement');
  });

  test('dialogue, main fantôme, combat, pause et conseils', async ({ page }) => {
    await battle(page);
    await shot(page, 'dialogue');
    await page.getByTestId('passer').click();
    await expect(page.locator('.banner')).not.toHaveClass(/show/);
    // Premier combat : la main fantôme désigne un héros (le plateau est caché, la main et sa consigne restent).
    await expect(page.getByTestId('guide')).toBeVisible();
    await shot(page, 'guide');
    // Premier geste fait (Brune avance) : la main s'en va, le HUD montre l'héroïne.
    await idle(page);
    await tap(page, 2, 6);
    await tap(page, 4, 6);
    await expect(page.getByTestId('guide')).toHaveCount(0);
    await idle(page);
    await shot(page, 'combat');
    await page.getByTestId('menu').click();
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    await shot(page, 'pause');
    // Les conseils diffèrent selon l'appareil (raccourcis clavier seulement avec une souris).
    await page.getByTestId('conseils').click();
    await expect(page.getByTestId('tuto-ok')).toBeVisible();
    await shot(page, 'conseils');
  });

  test('bilan de victoire', async ({ page }) => {
    await freshStart(page);
    await kev(page, '(k) => k.setAutoplay(true, 14)');
    await page.getByTestId('nouvelle-partie').click();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    await shot(page, 'bilan');
  });
});
