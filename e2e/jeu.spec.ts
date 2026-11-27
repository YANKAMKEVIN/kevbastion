import { expect, test } from '@playwright/test';
import { freshStart, kev, tap } from './helpers';

test.describe('Kevbastion', () => {
  test('écran titre sans erreur console', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await freshStart(page);
    await expect(page.locator('.logo')).toContainText('bastion');
    expect(errors).toEqual([]);
  });

  test("l'illustration de l'écran titre se charge", async ({ page }) => {
    await freshStart(page);
    const bg = await page.locator('.title-screen').evaluate((el) => getComputedStyle(el).backgroundImage);
    const url = /url\("([^"]+titre\.webp)"\)/.exec(bg)?.[1];
    expect(url).toBeTruthy();
    const res = await page.request.get(url as string);
    expect(res.status()).toBe(200);
  });

  test('premier combat joué à la main (toucher, déplacer, attaquer, finir le tour)', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('nouvelle-partie').click();
    await page.getByTestId('lancer').click();
    await expect(page.getByTestId('dialogue')).toBeVisible();
    await page.getByTestId('passer').click();
    await page.getByTestId('tuto-ok').click();
    // Sélection de Brune (2,6) puis déplacement vers (4,6).
    await tap(page, 2, 6);
    await expect(page.locator('.unit-name')).toContainText('Brune');
    await tap(page, 4, 6);
    await expect.poll(() => kev<{ x: number; y: number }>(page, '(k) => k.state().units.find((u) => u.id === "brune").pos')).toEqual({ x: 4, y: 6 });
    // Attendre puis fin du tour : la Rouille joue et la main revient aux héros.
    await page.getByTestId('attendre').click();
    // Un héros peut encore agir : il faut confirmer la fin du tour.
    await page.getByTestId('fin-tour').click();
    await expect(page.locator('.toast.show')).toContainText('encore agir');
    await page.getByTestId('fin-tour').click();
    await expect.poll(() => kev<number>(page, '(k) => k.state().turn'), { timeout: 30_000 }).toBe(2);
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase'), { timeout: 30_000 }).toBe('heros');
  });

  test('attaque avec prévisualisation et confirmation', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('nouvelle-partie').click();
    await page.getByTestId('lancer').click();
    await page.getByTestId('passer').click();
    await page.getByTestId('tuto-ok').click();
    // On rapproche un ennemi pour tester l'attaque (état de test contrôlé).
    await kev(page, '(k) => { const s = k.state(); s.units.find((u) => u.team === "rouille").pos = { x: 3, y: 6 }; k.app.battle.renderer.setBattle(s, "foret"); k.app.battle.refresh(); }');
    await tap(page, 2, 6);
    await page.locator('[data-skill=frappe]').click();
    // Une seule cible possible : elle est présélectionnée et l'aperçu s'affiche.
    await expect(page.locator('.hud-preview')).toBeVisible();
    await expect(page.locator('.preview-line')).toContainText('Rouillard');
    const hpBefore = await kev<number>(page, '(k) => k.state().units.find((u) => u.team === "rouille" && u.pos.x === 3 && u.pos.y === 6).hp');
    await page.getByTestId('confirmer').click();
    await expect.poll(() => kev<number>(page, '(k) => k.state().units.find((u) => u.team === "rouille" && u.pos.x === 3 && u.pos.y === 6)?.hp ?? 0')).toBeLessThan(hpBefore);
  });

  test('la partie est sauvegardée et le combat reprend après rechargement', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('nouvelle-partie').click();
    await page.getByTestId('lancer').click();
    await page.getByTestId('passer').click();
    await page.getByTestId('tuto-ok').click();
    await page.getByTestId('fin-tour').click();
    await page.getByTestId('fin-tour').click();
    await expect.poll(() => kev<number>(page, '(k) => k.state().turn'), { timeout: 30_000 }).toBe(2);
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase'), { timeout: 30_000 }).toBe('heros');
    await page.reload();
    await expect(page.getByTestId('reprendre')).toBeVisible();
    await page.getByTestId('reprendre').click();
    await expect.poll(() => kev<number>(page, '(k) => k.state().turn')).toBe(2);
  });

  test('campement : composer l’escouade et acheter une amélioration', async ({ page }) => {
    await freshStart(page);
    await page.evaluate(() => {
      const k = (window as unknown as { __KEV__: { app: { data: { eclats: number }; save(): void } } }).__KEV__;
      k.app.data.eclats = 200;
      k.app.save();
    });
    await page.getByTestId('nouvelle-partie').click();
    await page.evaluate(() => {
      const k = (window as unknown as { __KEV__: { app: { data: { eclats: number }; save(): void } } }).__KEV__;
      k.app.data.eclats = 200;
    });
    await page.getByTestId('escouade').click();
    await page.locator('.up-btn').first().click();
    await expect.poll(() => kev<number>(page, '(k) => k.data().eclats')).toBe(160);
    await page.getByTestId('retour-carte').click();
    await expect(page.getByTestId('lancer')).toBeVisible();
  });
});
