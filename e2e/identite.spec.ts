// Identité « tapisserie et bannières » : le verbe et les entrées de l'accueil, la police de titre, les oriflammes
// (vrais boutons, cibles de 48 px, focus visible), la matière du HUD, la Rouille qui ronge le cadre quand elle
// avance, et les mouvements au repos coupés en mouvement réduit.
import { expect, test, type Page } from '@playwright/test';
import { firstBattle, freshStart, idle, kev, openMap, settled } from './helpers';

const LIN = 'rgb(231, 222, 200)';
const VERT_FONCE = 'rgb(54, 80, 63)';
const ROUILLE_FONCE = 'rgb(138, 59, 28)';

/** Nom de l'animation d'un élément ou d'un de ses pseudo-éléments (« none » quand rien ne tourne). */
const anim = (page: Page, sel: string, pseudo?: string) =>
  page.locator(sel).first().evaluate((el, p) => getComputedStyle(el, p ?? undefined).animationName, pseudo);

/** Boutons visibles dont la boîte fait moins de 48 px (les repères de la carte étendent leur zone de toucher). */
const under48 = (page: Page, scope: string) =>
  page.evaluate(
    (s) =>
      [...document.querySelectorAll<HTMLElement>(`${s} button`)]
        .filter((b) => b.getClientRects().length > 0)
        .map((b) => ({ t: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim(), r: b.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 48 || r.height < 48)
        .map(({ t, r }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
    scope,
  );

const rustLevel = (page: Page) => page.locator('.hud [data-testid="rouille"]').evaluate((e) => Number((e as HTMLElement).dataset.niveau));

test.describe('identité : tapisserie et bannières', () => {
  test('accueil : « Tenir le rempart », puis les entrées de la campagne, brodées en Grenze Gotisch', async ({ page }) => {
    await freshStart(page);
    // Nouveau joueur : une grande oriflamme et un fanion.
    const titre = page.locator('.title-screen');
    await expect(titre.getByRole('button')).toHaveText(['Tenir le rempart', 'Options']);
    await expect(titre.getByRole('button', { name: /jouer/i })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Rempart' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Autres entrées' })).toBeVisible();
    // La police de titre vient des fichiers du jeu, pas d'un service en ligne.
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('700 20px "Grenze Gotisch"'))).toBe(true);
    for (const sel of ['.logo', '.btn.title-go']) expect(await page.locator(sel).evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Grenze Gotisch');
    expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))).toContain('Grenze Gotisch');
    expect(await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => !n.startsWith(location.origin)))).toEqual([]);

    // Campagne entamée : « Mission 2 » en grand, « Nouvelle partie » et « Options » en fanions.
    await kev(page, '(k) => { k.data().missions.m1 = { completed: true, stars: 2, bestTurns: 6 }; k.data().stats.victories = 1; k.app.go("titre"); }');
    await expect(titre.getByRole('button')).toHaveText(['Mission 2', 'Nouvelle partie', 'Options']);
    await expect(page.getByTestId('continuer')).toHaveAccessibleName('Continuer la campagne : mission 2');
    await expect(page.locator('.title-meta')).toHaveText(/2 \/ 30\s+·\s+1 victoire/);

    // Combat en cours : « Reprendre le combat », et la carte reste à portée.
    await kev(page, '(k) => { k.app.newGame(); }');
    await page.getByTestId('passer').click();
    await idle(page);
    await kev(page, '(k) => k.app.go("titre")');
    await expect(titre.getByRole('button')).toHaveText(['Reprendre le combat', 'Carte', 'Nouvelle partie', 'Options']);
    await settled(page);
    expect(await under48(page, '.title-screen')).toEqual([]);
  });

  test('oriflammes : vrais boutons, 48 px au moins, focus clavier entier et visible', async ({ page }) => {
    await freshStart(page);
    expect(await under48(page, '.title-screen')).toEqual([]);
    // Aucun bouton n'est découpé : la forme est portée par un pseudo-élément, le contour de focus reste entier.
    const shapes = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => ({ clip: getComputedStyle(b).clipPath, queue: getComputedStyle(b, '::after').clipPath, radius: getComputedStyle(b).borderTopLeftRadius })));
    for (const s of shapes) {
      expect(s.clip).toBe('none');
      expect(s.queue).toContain('polygon');
      expect(s.radius).toBe('0px');
    }
    await page.keyboard.press('Tab');
    const go = page.getByTestId('nouvelle-partie');
    await expect(go).toBeFocused();
    const ring = await go.evaluate((e) => {
      const cs = getComputedStyle(e);
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, halo: cs.boxShadow };
    });
    expect(ring.style).toBe('solid');
    expect(ring.width).toBeGreaterThanOrEqual(3);
    expect(ring.color).toBe(LIN);
    expect(ring.halo).toContain('rgb(42, 38, 32)');
    // Grande oriflamme : laine verte, fil lin ; fanions : lin teinté, fil brun.
    expect(await go.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])).toEqual([VERT_FONCE, LIN]);

    // Fenêtre : mêmes oriflammes, mêmes tailles.
    await page.getByRole('button', { name: 'Options' }).click();
    await settled(page);
    await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible();
    expect(await under48(page, '.modal')).toEqual([]);
    expect(await page.locator('.modal select, .modal input').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 48).length)).toBe(0);
    expect(await page.locator('.modal-wrap').evaluate((e) => getComputedStyle(e).backdropFilter)).toBe('none');
    await page.getByTestId('fermer-options').click();

    // Carte : chaque mission est un écu, la mission choisie a sa bannière héraldique.
    await openMap(page);
    await expect(page.locator('.mission-panel .mp-chef svg.ecu')).toHaveCount(1);
    await expect(page.locator('.mp-biome')).toHaveText(/Forêt dorée · Mission 1/);
    await expect(page.getByRole('button', { name: 'Mission 1 : Premières braises' })).toBeVisible();
    expect(await page.locator('.mk-num').first().evaluate((e) => getComputedStyle(e).clipPath)).toContain('polygon');
    expect(await under48(page, '.mission-panel')).toEqual([]);
  });

  test('HUD cousu : bannière de mission, écus, fanions (aucune pastille sombre arrondie)', async ({ page }) => {
    await firstBattle(page);
    await page.getByTestId('roster-brune').click();
    await idle(page);
    // Le tour et l'objectif sont brodés sur une bannière de lin, les ressources du héros sur sa fiche de lin.
    await expect(page.locator('.hud-banniere .hud-turn')).toHaveText('Tour 1 / 15');
    await expect(page.locator('.hud-banniere .hud-objective')).toHaveText(/Vaincre tous les ennemis/);
    for (const sel of ['.hud-banniere', '.hud-unit', '.skill:not(.active)']) expect(await page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor), sel).toBe(LIN);
    expect(await page.locator('.hud-bottom').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(VERT_FONCE);
    expect(await page.getByTestId('fin-tour').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(ROUILLE_FONCE);
    const rounded = await page.evaluate(() => [...document.querySelectorAll('.hud *')].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0).map((e) => e.className));
    expect(rounded).toEqual([]);
    // Les boutons gardent leur nom et leur taille.
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Vitesse' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Brune la Bastion|^Brune/ }).first()).toBeVisible();
    await expect(page.getByTestId('fin-tour')).toHaveText('Fin du tour');
    expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.hud button')].filter((b) => b.getClientRects().length > 0 && (b.getBoundingClientRect().width < 44 || b.getBoundingClientRect().height < 44)).map((b) => b.className))).toEqual([]);
  });

  test('la Rouille ronge les bords de l’écran quand elle avance', async ({ page }) => {
    await firstBattle(page);
    const frame = page.locator('.hud [data-testid="rouille"]');
    await expect(frame).toHaveAttribute('aria-hidden', 'true');
    expect(await frame.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    // Premier tour, phase des héros : à peine aux coins.
    const calme = await rustLevel(page);
    expect(calme).toBeCloseTo(0.12, 2);
    const scale = (): Promise<number> => page.locator('.hud .rb-avance').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
    await settled(page);
    const loin = await scale();
    // Fin du tour : pendant la phase de la Rouille, le cadre s'avance (niveau et échelle).
    // (deux appuis : le premier prévient que des héros peuvent encore agir)
    await page.getByTestId('fin-tour').click();
    await expect(page.locator('.toast.show')).toContainText('encore agir');
    await page.getByTestId('fin-tour').click();
    await expect.poll(() => rustLevel(page), { intervals: [50] }).toBeGreaterThanOrEqual(calme + 0.3);
    await expect.poll(scale, { intervals: [100] }).toBeLessThan(loin - 0.02);
    // Les héros reprennent la main : elle recule, mais elle a gagné un peu de terrain depuis le tour 1.
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase + k.state().turn'), { timeout: 60_000 }).toBe('heros2');
    await idle(page);
    const tour2 = await rustLevel(page);
    expect(tour2).toBeGreaterThan(calme);
    expect(tour2).toBeLessThan(calme + 0.3);
    // En combat, elle ne bouge que lorsqu'elle avance : aucune boucle au repos par-dessus le plateau.
    expect(await anim(page, '.hud .rouille-bords')).toBe('none');
    // Seuls transform et opacity bougent.
    expect(await page.locator('.hud .rb-avance').evaluate((e) => getComputedStyle(e).transitionProperty)).toBe('transform, opacity');
  });

  test('mouvement au repos : étoffes au vent et Rouille qui respire ; coupés en mouvement réduit', async ({ page }) => {
    await freshStart(page);
    expect(await anim(page, '.btn.title-go', '::after')).toBe('flotte');
    expect(await anim(page, '.tenture-toile', '::after')).toBe('franges');
    expect(await anim(page, '.tenture-toile', '::before')).toBe('pli');
    expect(await anim(page, '.title-screen .rouille-bords')).toBe('ronge');
    // Rien de ce qui bouge au repos ne déplace un bouton (le doigt ne court pas après sa cible).
    expect(await anim(page, '.btn.title-go')).not.toBe('flotte');
    const a = await page.getByTestId('nouvelle-partie').boundingBox();
    await page.waitForTimeout(400);
    expect(await page.getByTestId('nouvelle-partie').boundingBox()).toEqual(a);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await anim(page, '.btn.title-go', '::after')).toBe('none');
    expect(await anim(page, '.tenture-toile', '::after')).toBe('none');
    expect(await anim(page, '.tenture-toile', '::before')).toBe('none');
    expect(await anim(page, '.title-screen .rouille-bords')).toBe('none');
    expect(await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').length)).toBe(0);
    // En combat : les avancées du cadre rongé sont immédiates.
    await page.getByTestId('nouvelle-partie').click();
    await page.getByTestId('passer').click();
    await idle(page);
    expect(await anim(page, '.hud .rouille-bords')).toBe('none');
    expect(await page.locator('.hud .rb-avance').evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBeLessThan(0.001);
  });
});
