import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev, tap } from './helpers';

async function firstBattle(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByTestId('nouvelle-partie').click();
  await page.getByTestId('lancer').click();
  await page.getByTestId('passer').click();
  await page.getByTestId('tuto-ok').click();
}

const brunePos = (page: Page) => kev<{ x: number; y: number }>(page, '(k) => k.state().units.find((u) => u.id === "brune").pos');

test.describe('commandes au doigt', () => {
  test('sélectionner, déplacer puis annuler le déplacement', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Parcours tactile (mobile)');
    expect(await page.evaluate(() => navigator.maxTouchPoints > 0)).toBe(true);
    await firstBattle(page);
    await tap(page, 2, 6);
    await expect(page.locator('.unit-name')).toContainText('Brune');
    await tap(page, 4, 6);
    await expect.poll(() => brunePos(page)).toEqual({ x: 4, y: 6 });
    await idle(page);
    await page.getByTestId('annuler-deplacement').tap();
    await expect.poll(() => brunePos(page)).toEqual({ x: 2, y: 6 });
    await idle(page);
    // Après annulation, Brune peut de nouveau se déplacer.
    await tap(page, 3, 6);
    await expect.poll(() => brunePos(page)).toEqual({ x: 3, y: 6 });
  });

  test('viser un ennemi, revenir en arrière, puis confirmer par un second toucher', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Parcours tactile (mobile)');
    await firstBattle(page);
    await kev(page, '(k) => { const s = k.state(); s.units.find((u) => u.team === "rouille").pos = { x: 3, y: 6 }; k.app.battle.renderer.setBattle(s, "foret"); k.app.battle.refresh(); }');
    const foeHp = () => kev<number>(page, '(k) => k.state().units.find((u) => u.team === "rouille" && u.pos.x === 3 && u.pos.y === 6)?.hp ?? 0');
    const hp = await foeHp();
    await tap(page, 2, 6);
    // Toucher l'ennemi adjacent : attaque de base prévisualisée, rien n'est encore joué.
    await tap(page, 3, 6);
    await expect(page.locator('.hud-preview')).toBeVisible();
    await page.getByTestId('retour-cible').tap();
    await expect(page.locator('.hud-preview')).toBeHidden();
    expect(await foeHp()).toBe(hp);
    // Toucher deux fois la même cible confirme.
    await tap(page, 3, 6);
    await expect(page.locator('.hud-preview')).toBeVisible();
    await tap(page, 3, 6);
    await expect.poll(foeHp).toBeLessThan(hp);
  });

  test('toucher hors du plateau désélectionne', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Parcours tactile (mobile)');
    await firstBattle(page);
    await tap(page, 2, 6);
    await expect(page.locator('.unit-name')).toContainText('Brune');
    await tap(page, -6, -6);
    await expect.poll(() => kev<string | null>(page, '(k) => k.app.battle.renderer.hl.selected')).toBeNull();
  });
});

test.describe('performances du rendu', () => {
  test('au repos le plateau redessine moins, et plus du tout quand l’onglet est caché', async ({ page }) => {
    await firstBattle(page);
    await page.waitForTimeout(1500);
    const draws = () => kev<number>(page, '(k) => k.app.battle.loop.draws');
    const fps = async (ms: number) => {
      const a = await draws();
      await page.waitForTimeout(ms);
      return ((await draws()) - a) / (ms / 1000);
    };
    expect(await fps(1000)).toBeLessThan(45);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await fps(600)).toBe(0);
    expect(await kev<boolean>(page, '(k) => k.app.battle.loop.active')).toBe(false);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await fps(600)).toBeGreaterThan(5);
  });

  test('le canevas respecte le DPR plafonné', async ({ page }) => {
    await firstBattle(page);
    const r = await page.evaluate(() => {
      const c = document.querySelector('canvas.board') as HTMLCanvasElement;
      return { ratio: c.width / c.clientWidth, dpr: window.devicePixelRatio };
    });
    expect(r.ratio).toBeLessThanOrEqual(2.01);
    expect(r.ratio).toBeCloseTo(Math.min(2, r.dpr), 1);
  });
});
