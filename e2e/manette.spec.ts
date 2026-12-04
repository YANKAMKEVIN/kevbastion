import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev } from './helpers';

/**
 * Manette (disposition standard), simulée : navigator.getGamepads rend une manette dont le test
 * enfonce les boutons. Avant : aucune manette n'était lue, le jeu n'était pas jouable à la manette.
 */
const IDX = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
type Btn = keyof typeof IDX;

async function plugPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const gp = { id: 'Manette de test', index: 0, connected: true, mapping: 'standard', buttons, axes: [0, 0, 0, 0], timestamp: 0 };
    (window as unknown as { __pad: typeof gp }).__pad = gp;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [gp], configurable: true });
  });
}

/** Un appui bref : enfoncé deux images, relâché deux images. */
async function press(page: Page, b: Btn): Promise<void> {
  await page.evaluate(async (i) => {
    const gp = (window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    window.dispatchEvent(new Event('gamepadconnected'));
    (gp.buttons[i] as { pressed: boolean }).pressed = true;
    await frame();
    await frame();
    (gp.buttons[i] as { pressed: boolean }).pressed = false;
    await frame();
    await frame();
  }, IDX[b]);
}

const focusedId = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.textContent?.trim() ?? null);

/** Croix vers le bas jusqu'à l'élément voulu (en boucle), puis A. */
async function choose(page: Page, id: string): Promise<void> {
  for (let i = 0; i < 12 && (await focusedId(page)) !== id; i++) await press(page, 'down');
  expect(await focusedId(page)).toBe(id);
  await press(page, 'a');
}

async function battleByPad(page: Page): Promise<void> {
  await plugPad(page);
  await freshStart(page);
  // « Tenir le rempart » lance directement la mission 1 ; B passe le dialogue et le combat commence.
  await choose(page, 'nouvelle-partie');
  await expect(page.getByTestId('dialogue')).toBeVisible();
  await press(page, 'b');
  await expect(page.getByTestId('dialogue')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __KEV__: { app: { battle: { mode: string } | null } } }).__KEV__.app.battle?.mode)).toBe('idle');
}

test.describe('manette', () => {
  test.skip(({ isMobile }) => isMobile, 'Manette branchée sur ordinateur');

  test('du titre au combat sans clavier ni souris : croix, A, B', async ({ page }) => {
    await battleByPad(page);
    expect(await kev<string>(page, '(k) => k.screen()')).toBe('combat');
    expect(await kev<string>(page, '(k) => `${k.state().turn}:${k.state().phase}`')).toBe('1:heros');
  });

  test('sur le plateau : A fait apparaître le curseur, la croix le promène, A sélectionne et déplace', async ({ page }) => {
    await battleByPad(page);
    await press(page, 'a');
    const c0 = await kev<{ x: number; y: number } | null>(page, '(k) => k.app.battle.sel.cursor');
    expect(c0).not.toBeNull();
    // Rien n'a été joué : A n'a pas fini le tour.
    expect(await kev<string>(page, '(k) => k.state().phase')).toBe('heros');
    // RB : héros suivant (le curseur le suit) ; A sur un héros le sélectionne.
    await press(page, 'rb');
    const sel = await kev<string>(page, '(k) => k.app.battle.sel.selected');
    expect(sel).toBeTruthy();
    expect(await kev<unknown>(page, '(k) => k.app.battle.sel.cursor')).toEqual(await kev<unknown>(page, `(k) => k.state().units.find((u) => u.id === "${sel}").pos`));
    // Croix jusqu'à une case turquoise, puis A : le héros s'y rend.
    const dest = await kev<{ x: number; y: number }>(page, `(k) => {
      const b = k.app.battle; const u = b.unit;
      return [...b.renderer.hl.move].map((n) => ({ x: n % 1000, y: Math.floor(n / 1000) })).find((p) => Math.abs(p.x - u.pos.x) + Math.abs(p.y - u.pos.y) === 1);
    }`);
    for (let i = 0; i < 10; i++) {
      const c = (await kev<{ x: number; y: number }>(page, '(k) => k.app.battle.sel.cursor'));
      if (c.x === dest.x && c.y === dest.y) break;
      await press(page, c.x !== dest.x ? (c.x < dest.x ? 'right' : 'left') : c.y < dest.y ? 'down' : 'up');
    }
    await press(page, 'a');
    await idle(page);
    expect(await kev<unknown>(page, `(k) => k.state().units.find((u) => u.id === "${sel}").pos`)).toEqual(dest);
  });

  test('X parcourt les compétences, B revient, Y fait attendre, Select finit le tour', async ({ page }) => {
    await battleByPad(page);
    await press(page, 'rb');
    const sel = await kev<string>(page, '(k) => k.app.battle.sel.selected');
    await press(page, 'x');
    expect(await kev<string>(page, '(k) => k.app.battle.sel.mode')).toBe('target');
    const first = await kev<string>(page, '(k) => k.app.battle.sel.skill');
    await press(page, 'x');
    const second = await kev<string | null>(page, '(k) => k.app.battle.sel.skill');
    expect(second).not.toBe(first);
    await press(page, 'b');
    expect(await kev<string>(page, '(k) => k.app.battle.sel.mode')).toBe('unit');
    await press(page, 'y');
    await idle(page);
    expect(await kev<boolean>(page, `(k) => k.state().units.find((u) => u.id === "${sel}").acted`)).toBe(true);
    // Fin du tour : deux appuis (protection contre la fin de tour accidentelle).
    await press(page, 'select');
    expect(await kev<string>(page, '(k) => k.state().phase')).toBe('heros');
    await press(page, 'select');
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase')).not.toBe('heros');
  });

  test('Start ouvre la pause (la Rouille attend), la croix circule dans la fenêtre, B la ferme', async ({ page }) => {
    await battleByPad(page);
    await press(page, 'start');
    await expect(page.locator('.modal h2')).toHaveText('Pause');
    expect(await kev<boolean>(page, '(k) => k.app.battle.paused')).toBe(true);
    await expect(page.getByTestId('reprendre-combat')).toBeFocused();
    await press(page, 'down');
    await expect(page.getByRole('button', { name: 'Options' })).toBeFocused();
    await press(page, 'up');
    await press(page, 'up');
    await expect(page.getByTestId('quitter')).toBeFocused();
    await press(page, 'b');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
    expect(await kev<boolean>(page, '(k) => k.app.battle.paused')).toBe(false);
    expect(await kev<string>(page, '(k) => k.screen()')).toBe('combat');
  });

  test('options : gauche / droite règlent le volume et les listes ; B ferme', async ({ page }) => {
    await plugPad(page);
    await freshStart(page);
    await choose(page, 'Options');
    await expect(page.getByTestId('fermer-options')).toBeFocused();
    await press(page, 'down');
    const vol = page.locator('input[type=range]').first();
    await expect(vol).toBeFocused();
    const before = Number(await vol.inputValue());
    await press(page, 'left');
    expect(Number(await vol.inputValue())).toBe(Math.max(0, before - 10));
    const sound0 = await kev<number>(page, '(k) => k.data().settings.volume');
    expect(sound0).toBeCloseTo(Math.max(0, before - 10) / 100, 5);
    // Jusqu'à la difficulté : droite passe à « Difficile ».
    for (let i = 0; i < 3; i++) await press(page, 'down');
    const diff = page.locator('select').nth(1);
    await expect(diff).toBeFocused();
    await press(page, 'right');
    expect(await kev<string>(page, '(k) => k.data().settings.difficulty')).toBe('difficile');
    await press(page, 'b');
    await expect(page.locator('.modal-wrap')).toHaveCount(0);
  });

  test('B remonte les écrans comme le bouton retour : campement → carte → titre, et ne quitte jamais', async ({ page }) => {
    await plugPad(page);
    await freshStart(page);
    // Un nouveau joueur va droit au combat : la carte s'ouvre ici par le crochet de test.
    await kev(page, '(k) => k.app.go("carte")');
    await choose(page, 'escouade');
    await expect.poll(() => kev<string>(page, '(k) => k.screen()')).toBe('camp');
    await press(page, 'b');
    await expect.poll(() => kev<string>(page, '(k) => k.screen()')).toBe('carte');
    await press(page, 'b');
    await expect.poll(() => kev<string>(page, '(k) => k.screen()')).toBe('titre');
    await press(page, 'b');
    expect(await kev<string>(page, '(k) => k.screen()')).toBe('titre');
    await expect(page.getByTestId('nouvelle-partie')).toBeVisible();
  });
});
