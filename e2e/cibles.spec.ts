import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev, openMap, settled, tap } from './helpers';

/**
 * Contrôles visibles dont la zone de toucher fait moins de 44 × 44 px.
 * Une pastille plus petite compte comme assez grande si sa zone de toucher (pseudo-élément) l'étend :
 * on vérifie au point près, à 21 px du centre dans les quatre directions.
 */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, select, input, a[href]')) {
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 44 && r.height >= 44) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const hits = [[cx - 21, cy], [cx + 21, cy], [cx, cy - 21], [cx, cy + 21]].every(([x, y]) => {
        const hit = document.elementFromPoint(x as number, y as number);
        return hit !== null && (hit === el || el.contains(hit));
      });
      if (!hits) out.push(`${(el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().slice(0, 40)} (${Math.round(r.width)}×${Math.round(r.height)})`);
    }
    return out;
  });
}

test.describe('cibles tactiles de 44 px', () => {
  test.skip(({ isMobile }) => !isMobile, 'Cibles au doigt (mobile)');

  test('titre, carte, campement et options', async ({ page }) => {
    await freshStart(page);
    expect(await smallTargets(page)).toEqual([]);
    await page.getByRole('button', { name: 'Options' }).tap();
    await expect(page.locator('.modal h2')).toHaveText('Options');
    expect(await smallTargets(page)).toEqual([]);
    await page.getByTestId('fermer-options').tap();
    // Toutes les missions débloquées : chaque pastille de la carte doit se toucher facilement.
    await page.evaluate(() => {
      const k = (window as unknown as { __KEV__: { data(): { missions: Record<string, unknown> }; app: { go(s: string): void } } }).__KEV__;
      for (let i = 1; i <= 10; i++) k.data().missions[`m${i}`] = { completed: true, stars: 3, bestTurns: 5 };
      k.app.go('carte');
    });
    await expect(page.getByTestId('mission-m10')).toBeEnabled();
    expect(await smallTargets(page)).toEqual([]);
    await page.getByTestId('escouade').tap();
    await expect(page.locator('.camp-screen')).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
  });

  test('combat : HUD, liste des héros, aperçu et menu de pause', async ({ page }) => {
    await freshStart(page);
    await page.getByTestId('nouvelle-partie').tap();
    await expect(page.getByTestId('dialogue')).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    await page.getByTestId('passer').tap();
    await idle(page);
    expect(await smallTargets(page)).toEqual([]);
    // Un ennemi au contact de Brune : compétence choisie, l'aperçu (Retour / Confirmer) s'affiche.
    await kev(page, '(k) => { const s = k.state(); s.units.find((u) => u.team === "rouille").pos = { x: 3, y: 6 }; k.app.battle.renderer.setBattle(s, "foret"); k.app.battle.refresh(); }');
    await tap(page, 2, 6);
    await page.locator('[data-skill=frappe]').tap();
    await expect(page.locator('.hud-preview')).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    await page.getByTestId('retour-cible').tap();
    await page.getByTestId('menu').tap();
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    expect(await smallTargets(page)).toEqual([]);
  });
});

test.describe('téléphone couché', () => {
  test.skip(({ isMobile }) => !isMobile, 'Cibles au doigt (mobile)');
  test.use({ viewport: { width: 863, height: 393 } });

  test('boutons d’action visibles sans défiler et cibles de 44 px (titre, carte, conseils, combat)', async ({ page }) => {
    await freshStart(page);
    await settled(page);
    expect(await smallTargets(page)).toEqual([]);
    // Le gros bouton de l'accueil reste entier à l'écran, téléphone couché aussi.
    await expect(page.getByTestId('nouvelle-partie')).toBeInViewport({ ratio: 1 });
    await openMap(page);
    // Avant : « Lancer la mission » était sous le bas du panneau, il fallait le faire défiler pour le trouver.
    await expect(page.getByTestId('lancer')).toBeInViewport({ ratio: 1 });
    expect(await smallTargets(page)).toEqual([]);
    await page.getByTestId('lancer').tap();
    await page.getByTestId('passer').tap();
    await idle(page);
    expect(await smallTargets(page)).toEqual([]);
    // Les conseils (menu de pause) sont plus hauts que l'écran : leur bouton reste collé en bas, visible.
    await page.getByTestId('menu').tap();
    await page.getByTestId('conseils').tap();
    await settled(page);
    await expect(page.getByTestId('tuto-ok')).toBeInViewport({ ratio: 1 });
    await page.getByTestId('tuto-ok').tap();
    expect(await smallTargets(page)).toEqual([]);
  });
});
