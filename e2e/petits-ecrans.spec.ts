import { expect, test } from '@playwright/test';
import { freshStart, idle, kev } from './helpers';

/**
 * Barre d'actions du combat sur petits téléphones. Avant : la barre défilait sans le montrer ;
 * « Annuler » (le déplacement) était caché sur tous les téléphones en portrait, « Attendre » aussi
 * jusqu'à 360 px, et en paysage (568 à 740 px) même des compétences.
 */
const SIZES = [
  [320, 568], [360, 640], [412, 915], [568, 320], [640, 360], [740, 360], [915, 412],
] as const;

test.describe('barre d’actions sur petits écrans', () => {
  test.skip(({ isMobile }) => !isMobile, 'Téléphones');

  for (const [w, h] of SIZES) {
    test(`${w}×${h} : compétences, Attendre, Annuler et Fin du tour visibles, sans défiler, ≥ 44 px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await freshStart(page);
      await page.getByTestId('nouvelle-partie').tap();
      await page.getByTestId('lancer').tap();
      await page.getByTestId('passer').tap();
      await page.getByTestId('tuto-ok').tap();
      await page.getByTestId('roster-isko').tap();
      // Un déplacement fait apparaître « Annuler » : la barre est alors la plus chargée.
      await kev(page, `(k) => { const b = k.app.battle; const u = b.unit;
        const t = [...b.renderer.hl.move].map((n) => ({ x: n % 1000, y: Math.floor(n / 1000) })).find((q) => q.x !== u.pos.x || q.y !== u.pos.y);
        return b.run([{ type: 'move', unitId: u.id, to: t }]); }`);
      await idle(page);
      await expect(page.getByTestId('annuler-deplacement')).toBeVisible();
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.hud-bottom button')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            const c = (e.parentElement as HTMLElement).getBoundingClientRect();
            return r.left < c.left - 1 || r.right > c.right + 1 || r.right > innerWidth || r.bottom > innerHeight || r.width < 44 || r.height < 44;
          })
          .map((e) => e.textContent?.trim()),
      );
      expect(bad).toEqual([]);
      expect(await page.locator('.hud-bottom button').count()).toBe(6);
      // Le bouton « Annuler » marche au doigt.
      await page.getByTestId('annuler-deplacement').tap();
      await idle(page);
      expect(await kev<boolean>(page, '(k) => k.state().units.find((u) => u.id === "isko").moved')).toBe(false);
    });
  }
});
