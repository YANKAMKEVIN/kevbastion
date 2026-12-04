// Grille tirée du top 10 mobile, mesurée sur un téléphone debout (Pixel 7, 412 × 915) : un seul gros bouton
// sous le pouce, deux touchers au plus avant de jouer, main fantôme jusqu'au premier geste (fait en moins
// de 10 s, puis plus jamais), textes lisibles, cibles d'au moins 44 px, bilan qui arrive en file.
import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev, settled } from './helpers';

/** Textes visibles dont le contraste (alpha et opacité composés, pire arrêt des dégradés) est sous 4,5:1. */
function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (c: string): number[] => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (c: number[]): number => 0.2126 * lin(c[0] ?? 0) + 0.7152 * lin(c[1] ?? 0) + 0.0722 * lin(c[2] ?? 0);
    const ratio = (a: number[], b: number[]): number => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
      return (x + 0.05) / (y + 0.05);
    };
    const backgrounds = (el: Element): number[][] => {
      const layers: number[][][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage.includes('linear-gradient') && !cs.backgroundImage.includes('url(')) {
          const stops = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map(parse);
          layers.push(stops);
          if (stops.every((g) => (g[3] ?? 1) >= 1)) break;
          continue;
        }
        const c = parse(cs.backgroundColor);
        if (c.length >= 3 && (c[3] ?? 1) > 0) layers.push([c]);
        if (c.length >= 3 && (c[3] ?? 1) >= 1) break;
      }
      let bases = [[42, 38, 32]];
      for (const cols of layers.reverse())
        bases = bases.flatMap((b) => cols.map((c) => b.map((v, i) => v * (1 - (c[3] ?? 1)) + (c[i] ?? 0) * (c[3] ?? 1))));
      return bases;
    };
    const bad: string[] = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('button:disabled')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
      let op = 1;
      for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      if (op < 0.05) continue; // bannière déjà effacée
      const col = parse(cs.color);
      // Texte en dégradé découpé (logo) : lisible par son ombre, hors mesure.
      if ((col[3] ?? 1) === 0) continue;
      const a = (col[3] ?? 1) * op;
      const worst = Math.min(...backgrounds(el).map((bg) => ratio(col.slice(0, 3).map((v, i) => v * a + (bg[i] ?? 0) * (1 - a)), bg)));
      if (worst < 4.5) bad.push(`${el.textContent?.trim().slice(0, 30)} (${worst.toFixed(2)}:1)`);
    }
    return bad;
  });
}

/** Boutons visibles de moins de 44 × 44 px. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, [role=button], input, select')]
      .filter((e) => e.offsetParent && !e.closest('.hidden'))
      .map((e) => ({ t: e.textContent?.trim() || e.getAttribute('aria-label') || e.className, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ t, r }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
}

const guidePoint = (page: Page) =>
  page.locator('.guide').evaluate((g) => {
    const cs = getComputedStyle(g);
    return { x: parseFloat(cs.getPropertyValue('--gx')), y: parseFloat(cs.getPropertyValue('--gy')), step: (g as HTMLElement).dataset.step };
  });

test.describe('grille top 10', () => {
  test.skip(({ isMobile }) => !isMobile, 'Téléphone debout');

  test('accueil à un bouton, 2 touchers avant de jouer, premier geste guidé en moins de 10 s', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await freshStart(page);
    const t0 = Date.now();
    await settled(page);
    const vh = page.viewportSize()?.height ?? 0;

    // Accueil : un seul bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
    await expect(page.locator('.title-screen .btn.primary')).toHaveCount(1);
    const go = page.getByTestId('nouvelle-partie');
    await expect(go).toHaveText('Tenir le rempart');
    const box = await go.boundingBox();
    if (!box) throw new Error('oriflamme « Tenir le rempart » absente');
    expect(box.width).toBeGreaterThanOrEqual(240);
    expect(box.height).toBeGreaterThanOrEqual(52);
    const centre = (box.y + box.height / 2) / vh;
    expect(centre, `centre du bouton à ${(centre * 100).toFixed(1)} %`).toBeGreaterThanOrEqual(0.72);
    expect(centre).toBeLessThanOrEqual(0.79);
    // Le reste est discret : aucun autre bouton plein.
    expect(await page.locator('.title-screen button:not(.ghost)').count()).toBe(1);
    expect(await lowContrast(page)).toEqual([]);
    expect(await smallTargets(page)).toEqual([]);

    // Touchers jusqu'au plateau jouable : « Tenir le rempart », puis « Passer » le dialogue d'introduction.
    let taps = 0;
    await go.tap();
    taps++;
    await expect(page.getByTestId('dialogue')).toBeVisible();
    await page.getByTestId('passer').tap();
    taps++;
    await expect(page.getByTestId('dialogue')).toHaveCount(0);
    await idle(page);
    expect(taps).toBeLessThanOrEqual(2);
    expect(await kev<string>(page, '(k) => k.screen()')).toBe('combat');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);

    // La main fantôme montre un héros ; elle ne prend aucun toucher.
    const guide = page.getByTestId('guide');
    await expect(guide).toBeVisible();
    await expect(page.locator('.guide-hand')).toBeVisible();
    expect(await guide.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    await expect(page.locator('.guide-text')).toHaveText(/Touchez un héros/);
    let p = await guidePoint(page);
    expect(p.step).toBe('heros');

    // On touche « à travers » la main : le héros est choisi (aucun toucher sans effet).
    await page.touchscreen.tap(p.x, p.y);
    await expect.poll(() => kev<string | null>(page, '(k) => k.app.battle.sel.selected')).not.toBeNull();
    await expect.poll(async () => (await guidePoint(page)).step).toBe('case');
    await expect(page.locator('.guide-text')).toHaveText(/case turquoise/);
    p = await guidePoint(page);
    const before = await kev<string>(page, '(k) => JSON.stringify(k.app.battle.unit.pos)');
    await page.touchscreen.tap(p.x, p.y);
    await expect.poll(() => kev<string>(page, '(k) => JSON.stringify(k.app.battle.unit?.pos ?? null)')).not.toBe(before);
    const elapsed = Date.now() - t0;
    expect(elapsed, `premier geste en ${(elapsed / 1000).toFixed(1)} s`).toBeLessThan(10_000);

    // Premier geste fait : la main disparaît et le drapeau est enregistré dans la sauvegarde.
    await expect(guide).toHaveCount(0);
    expect(await kev<boolean>(page, '(k) => k.data().seenTutorial')).toBe(true);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kevbastion.save') ?? '{}').data?.seenTutorial)).toBe(true);
    await idle(page);
    expect(await lowContrast(page)).toEqual([]);
    expect(await smallTargets(page)).toEqual([]);

    // Au retour, plus de main : le joueur sait jouer. L'accueil propose de reprendre, toujours en un seul bouton.
    await page.reload();
    await settled(page);
    await expect(page.locator('.title-screen .btn.primary')).toHaveCount(1);
    await page.getByTestId('reprendre').tap();
    await idle(page);
    await page.waitForTimeout(400);
    await expect(guide).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('bilan : titre qui varie, phrase sur la performance, éléments en file, récompense en dernier', async ({ page }) => {
    await freshStart(page);
    await kev(page, '(k) => k.setAutoplay(true, 14)');
    await page.getByTestId('nouvelle-partie').tap();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    // Les boutons sont là tout de suite : la célébration ne bloque pas la main.
    await expect(page.getByTestId('continuer-resultats')).toBeVisible();
    const steps = await page.locator('.res-in').evaluateAll((els) => els.map((e) => ({ i: Number((e as HTMLElement).style.getPropertyValue('--i')), d: getComputedStyle(e).animationDelay, k: e.className })));
    expect(steps.map((s) => s.i)).toEqual(steps.map((_, i) => i));
    expect(steps[1]?.d).toBe('0.3s');
    expect(steps.at(-1)?.k).toContain('res-next');
    await settled(page);
    await expect(page.getByTestId('titre-bilan')).toHaveText(/\S/);
    await expect(page.getByTestId('phrase-bilan')).toHaveText(/en \d+ tours?, (sans perdre un héros|avec \d+ héros à terre)\./);
    await expect(page.getByTestId('recompense')).toHaveText(/^Mission 2 ouverte/);
    // Étoiles : pleines et en creux, la forme dit la même chose que la couleur.
    const stars = await page.locator('.res-stars .star').allTextContents();
    expect(stars.every((s) => s === '★' || s === '☆')).toBe(true);
    expect(await lowContrast(page)).toEqual([]);
    expect(await smallTargets(page)).toEqual([]);
  });

  test('mouvement réduit : le bilan s’affiche d’un coup', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await freshStart(page);
    await kev(page, '(k) => k.setAutoplay(true, 14)');
    await page.getByTestId('nouvelle-partie').tap();
    await expect(page.getByTestId('resultats')).toBeVisible({ timeout: 120_000 });
    const delays = await page.locator('.res-in').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationDelay));
    expect(delays.every((d) => d === '0s')).toBe(true);
  });
});
