import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev, tap } from './helpers';

const turnPhase = (page: Page) => kev<string>(page, '(k) => `${k.state().turn}:${k.state().phase}`');
const focused = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.textContent ?? null);

async function intro(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByTestId('nouvelle-partie').click();
  await page.getByTestId('lancer').click();
  await expect(page.getByTestId('dialogue')).toBeVisible();
}

async function firstBattle(page: Page): Promise<void> {
  await intro(page);
  await page.getByTestId('passer').click();
  await page.getByTestId('tuto-ok').click();
}

test.describe('clavier et fenêtres', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'bureau', 'Commandes au clavier (bureau)');
  });

  test('Entrée et Espace pendant le dialogue d’introduction ne jouent pas le tour derrière lui', async ({ page }) => {
    await intro(page);
    // Avant correction : deux Entrée pendant le dialogue terminaient le tour et la Rouille jouait derrière.
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
    }
    expect(await turnPhase(page)).toBe('1:heros');
    expect(await kev<number>(page, '(k) => k.app.battle.journal.length')).toBe(0);
  });

  test('dialogue : Entrée avance, Échap passe ; tutoriel : focus sur le bouton, Entrée ferme', async ({ page }) => {
    await intro(page);
    const text = () => page.locator('.dlg-text').textContent();
    const first = await text();
    await page.keyboard.press('Enter');
    await expect.poll(text).not.toBe(first);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('dialogue')).toHaveCount(0);
    await expect(page.getByTestId('tuto-ok')).toBeFocused();
    // Sur ordinateur, le tutoriel liste aussi les raccourcis clavier.
    await expect(page.locator('.tuto-list')).toContainText('Clavier');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('tuto-ok')).toHaveCount(0);
    expect(await turnPhase(page)).toBe('1:heros');
  });

  test('pause : focus sur « Reprendre », Tab reste dans la fenêtre, Échap ferme et rend le focus', async ({ page }) => {
    await firstBattle(page);
    await page.getByTestId('menu').click();
    await expect(page.getByTestId('reprendre-combat')).toBeFocused();
    await expect(page.locator('.modal')).toHaveAttribute('aria-modal', 'true');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('.modal'))).toBe(true);
    }
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.modal'))).toBe(true);
    // Entrée dans la pause n'atteint pas le plateau (pas de fin de tour).
    await page.getByTestId('reprendre-combat').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
    expect(await focused(page)).toBe('menu');
    expect(await turnPhase(page)).toBe('1:heros');
  });

  test('Échap sans rien à annuler ouvre le menu de pause ; avec une sélection, il l’annule d’abord', async ({ page }) => {
    await firstBattle(page);
    await tap(page, 2, 6);
    await expect(page.locator('.unit-name')).toContainText('Brune');
    await page.keyboard.press('Escape');
    expect(await kev<string | null>(page, '(k) => k.app.battle.sel.selected')).toBeNull();
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
  });

  test('la pause arrête vraiment la Rouille, qui reprend après « Reprendre »', async ({ page }) => {
    await firstBattle(page);
    await page.getByTestId('fin-tour').click();
    await page.getByTestId('fin-tour').click();
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase')).toBe('rouille');
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    expect(await kev<boolean>(page, '(k) => k.app.battle.paused')).toBe(true);
    // L'unité en cours finit son geste, puis plus rien ne bouge tant que la pause est ouverte.
    await page.waitForTimeout(1500);
    const frozen = await kev<number>(page, '(k) => k.app.battle.journal.length');
    await page.waitForTimeout(2500);
    expect(await kev<number>(page, '(k) => k.app.battle.journal.length')).toBe(frozen);
    expect(await kev<string>(page, '(k) => k.state().phase')).toBe('rouille');
    await page.getByTestId('reprendre-combat').click();
    await expect.poll(() => turnPhase(page), { timeout: 60_000 }).toBe('2:heros');
  });

  test('les options depuis la pause gardent la Rouille en pause jusqu’à leur fermeture', async ({ page }) => {
    await firstBattle(page);
    await page.getByTestId('fin-tour').click();
    await page.getByTestId('fin-tour').click();
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase')).toBe('rouille');
    await page.getByTestId('menu').click();
    await page.getByRole('button', { name: 'Options' }).click();
    await expect(page.locator('.modal h2')).toHaveText('Options');
    expect(await kev<boolean>(page, '(k) => k.app.battle.paused')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
    expect(await kev<boolean>(page, '(k) => k.app.battle.paused')).toBe(false);
    await expect.poll(() => turnPhase(page), { timeout: 60_000 }).toBe('2:heros');
  });

  test('Espace sur un bouton du HUD l’active sans faire aussi « Attendre » (pas de double action)', async ({ page }) => {
    await firstBattle(page);
    await tap(page, 2, 6);
    await idle(page);
    const btn = page.locator('[data-skill=frappe]');
    await btn.focus();
    await page.keyboard.press('Space');
    await idle(page);
    expect(await kev<boolean>(page, '(k) => k.state().units.find((u) => u.id === "brune").acted')).toBe(false);
    // Hors bouton, Espace reste le raccourci « Attendre ».
    await page.keyboard.press('Escape');
    await tap(page, 2, 6);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Space');
    await expect.poll(() => kev<boolean>(page, '(k) => k.state().units.find((u) => u.id === "brune").acted')).toBe(true);
  });

  test('options au titre : Échap ferme, la confirmation d’effacement se ferme seule, focus rendu', async ({ page }) => {
    await freshStart(page);
    await page.getByRole('button', { name: 'Options' }).click();
    await expect(page.getByTestId('fermer-options')).toBeFocused();
    await page.getByRole('button', { name: 'Effacer la sauvegarde' }).click();
    await expect(page.locator('.modal h2').last()).toHaveText('Effacer la sauvegarde');
    await page.keyboard.press('Escape');
    // Seule la confirmation se ferme ; on revient dans les options, sur le bouton qui l'avait ouverte.
    await expect(page.locator('.modal h2')).toHaveText(['Options']);
    await expect(page.getByRole('button', { name: 'Effacer la sauvegarde' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Options' })).toBeFocused();
  });

  test('le focus clavier est visible (contour doré)', async ({ page }) => {
    await freshStart(page);
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
    });
    expect(outline.tag).toBe('BUTTON');
    expect(outline.style).toBe('solid');
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });
});
