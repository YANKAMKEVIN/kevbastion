import { expect, test, type Page } from '@playwright/test';
import { freshStart, kev, tileScreen } from './helpers';

/** Gagne la première mission en mode automatique et s'arrête sur l'écran de bilan. */
async function winFirstMission(page: Page): Promise<void> {
  await freshStart(page);
  await kev(page, '(k) => k.setAutoplay(true, 14)');
  // « Tenir le rempart » lance directement la mission 1.
  await page.getByTestId('nouvelle-partie').click();
  await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
  await kev(page, '(k) => k.setAutoplay(false)');
}

/** Les données de campagne, hors temps de jeu (qui avance tout seul). */
const campaign = (page: Page) => kev<string>(page, '(k) => { const d = structuredClone(k.data()); d.stats.playSeconds = 0; return JSON.stringify(d); }');

test.describe('revoir le combat', () => {
  test('le bilan propose « Revoir le combat », le rejeu va au bout et reproduit le même dénouement', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await winFirstMission(page);
    const before = await campaign(page);
    const actions = await kev<number>(page, '(k) => k.app.lastBattle.actions.length');
    expect(actions).toBeGreaterThan(5);
    await kev(page, '(k) => { k.app.testSpeed = 14; }');
    await page.getByTestId('revoir').click();
    await expect.poll(() => kev<string>(page, '(k) => k.screen()')).toBe('rejeu');
    await expect(page.getByTestId('badge-rejeu')).toContainText(`/ ${actions}`);
    await expect(page.getByTestId('fin-tour')).toBeHidden();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    expect(await kev<boolean | null>(page, '(k) => k.app.replayMatched')).toBe(true);
    // Revoir ne rejoue pas la mission : ni XP, ni éclats, ni combat en cours sauvegardé.
    expect(await campaign(page)).toBe(before);
    expect(await kev<unknown>(page, '(k) => k.data().battle')).toBeNull();
    expect(errors).toEqual([]);
  });

  test('pendant le rejeu, toucher le plateau et les raccourcis n’ont aucun effet', async ({ page }) => {
    await winFirstMission(page);
    await page.getByTestId('revoir').click();
    await expect(page.getByTestId('badge-rejeu')).toBeVisible();
    const journal = () => kev<number>(page, '(k) => k.app.battle.journal.length');
    const hero = await kev<{ x: number; y: number }>(page, '(k) => k.state().units.find((u) => u.team === "heros").pos');
    const p = await tileScreen(page, hero.x, hero.y);
    await page.mouse.click(p.x, p.y);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    // Seules les actions du journal original sont rejouées, une à une.
    const total = await kev<number>(page, '(k) => k.app.lastBattle.actions.length');
    expect(await journal()).toBeLessThanOrEqual(total);
    expect(await kev<string | null>(page, '(k) => k.app.battle.renderer.hl.selected')).toBeNull();
  });

  test('quitter le rejeu par le menu ramène au bilan, et on peut le revoir encore', async ({ page }) => {
    await winFirstMission(page);
    await page.getByTestId('revoir').click();
    await expect(page.getByTestId('badge-rejeu')).toBeVisible();
    await page.getByTestId('menu').click();
    await page.getByTestId('quitter-rejeu').click();
    await expect(page.getByTestId('resultats')).toBeVisible();
    // Le combat abandonné ne déclenche pas de bilan fantôme plus tard.
    await page.waitForTimeout(1500);
    expect(await kev<string>(page, '(k) => k.screen()')).toBe('resultats');
    await kev(page, '(k) => { k.app.testSpeed = 14; }');
    await page.getByTestId('revoir').click();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    expect(await kev<boolean | null>(page, '(k) => k.app.replayMatched')).toBe(true);
    await page.getByTestId('continuer-resultats').click();
    await page.getByTestId('passer').click();
    await expect.poll(() => kev<string>(page, '(k) => k.screen()')).toBe('carte');
  });

  test('le menu du rejeu (ou Échap) met le rejeu en pause jusqu’à « Continuer le rejeu »', async ({ page }) => {
    await winFirstMission(page);
    await page.getByTestId('revoir').click();
    await expect(page.getByTestId('badge-rejeu')).toBeVisible();
    await page.getByTestId('menu').click();
    await expect(page.getByTestId('continuer-rejeu')).toBeFocused();
    const journal = () => kev<number>(page, '(k) => k.app.battle.journal.length');
    await page.waitForTimeout(1500);
    const frozen = await journal();
    await page.waitForTimeout(2000);
    expect(await journal()).toBe(frozen);
    await page.getByTestId('continuer-rejeu').click();
    await expect.poll(journal).toBeGreaterThan(frozen);
    if (test.info().project.name === 'bureau') {
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('quitter-rejeu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.modal-wrap')).toHaveCount(0);
    }
  });

  test('au doigt : le bouton « Revoir le combat » se touche et le rejeu démarre', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Parcours tactile (mobile)');
    await winFirstMission(page);
    const btn = page.getByTestId('revoir');
    const box = await btn.boundingBox();
    expect(box && box.height).toBeGreaterThanOrEqual(40);
    await btn.tap();
    await expect(page.getByTestId('badge-rejeu')).toBeVisible();
  });
});
