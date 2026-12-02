// Écart 3 du comparatif top 10 : aucun texte ne doit en recouvrir un autre, debout comme couché.
// Le titre de mission passait sur le HUD du combat (tour, objectif, « Passer ») pendant le récit d'ouverture.
import { expect, test } from '@playwright/test';
import { chevauchements } from './chevauchements';
import { freshStart, idle, settled } from './helpers';

for (const vue of [
  { nom: 'debout', viewport: { width: 390, height: 844 } },
  { nom: 'couché', viewport: { width: 844, height: 390 } },
]) {
  test.describe(`téléphone ${vue.nom}`, () => {
    test.skip(({ isMobile }) => !isMobile, 'mesure faite une fois, sur le projet mobile');
    test.use({ viewport: vue.viewport });

    test('récit d’ouverture puis combat : aucun texte superposé', async ({ page }) => {
      await freshStart(page);
      await page.getByTestId('nouvelle-partie').click();
      await expect(page.getByTestId('dialogue')).toBeVisible();
      await settled(page);
      expect(await chevauchements(page)).toEqual([]);
      await page.getByTestId('passer').click();
      await expect(page.getByTestId('dialogue')).toHaveCount(0);
      await idle(page);
      await page.waitForTimeout(1600); // la bannière « Tour 1 » s'efface
      expect(await chevauchements(page)).toEqual([]);
    });
  });
}
