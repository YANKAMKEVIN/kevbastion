import { expect, test } from '@playwright/test';
import { freshStart, kev } from './helpers';

/**
 * Parcours complet : un bot pilote les héros à travers les 10 missions
 * en passant par les vrais écrans (carte, lancement, résultats).
 */
test('parcours complet de la campagne par le bot', async ({ page }, info) => {
  test.skip(info.project.name !== 'bureau', 'Parcours complet joué une fois (bureau)');
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await freshStart(page);
  await kev(page, '(k) => k.setAutoplay(true, 14)');
  // « Tenir le rempart » lance directement la mission 1, puis le bilan mène à la carte.
  await page.getByTestId('nouvelle-partie').click();
  await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 240_000 });
  await page.getByTestId('continuer-resultats').click();
  for (let i = 1; i <= 10; i++) {
    let won = await kev<boolean>(page, `(k) => !!k.data().missions.m${i}?.completed`);
    for (let attempt = 0; attempt < 3 && !won; attempt++) {
      await page.getByTestId(`mission-m${i}`).click();
      await page.getByTestId('lancer').click();
      await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 240_000 });
      won = await kev<boolean>(page, `(k) => !!k.data().missions.m${i}?.completed`);
      await page.getByTestId('continuer-resultats').click();
    }
    expect(won, `mission ${i}`).toBe(true);
  }
  const done = await kev<number>(page, '(k) => Object.values(k.data().missions).filter((m) => m.completed).length');
  expect(done).toBe(10);
  expect(errors).toEqual([]);
});
