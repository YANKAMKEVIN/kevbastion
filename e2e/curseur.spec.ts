import { expect, test, type Page } from '@playwright/test';
import { freshStart, idle, kev } from './helpers';

/**
 * Jouer sans souris ni doigt : les flèches promènent un curseur sur le plateau, Entrée agit sur sa
 * case. Avant : au clavier on ne pouvait ni déplacer un héros ni choisir sa cible (seulement
 * attendre ou finir le tour), la mission 1 était donc impossible à gagner sans souris.
 */
type P = { x: number; y: number };
type Act = { type: string; unitId?: string; to?: P; skillId?: string; target?: P };

const cursor = (page: Page) => kev<P | null>(page, '(k) => k.app.battle.sel.cursor');
const selected = (page: Page) => kev<string | null>(page, '(k) => k.app.battle.sel.selected');

async function firstBattle(page: Page): Promise<void> {
  await freshStart(page);
  await page.getByTestId('nouvelle-partie').click();
  await expect(page.getByTestId('dialogue')).toBeVisible();
  // Échap passe le dialogue d'introduction : le combat commence.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('dialogue')).toHaveCount(0);
  await idle(page);
  // Animations accélérées (comme le parcours du bot), mais c'est bien le clavier qui joue.
  await page.evaluate(() => ((window as unknown as { __KEV__: { app: { testSpeed: number } } }).__KEV__.app.testSpeed = 6));
}

/** Amène le curseur sur une case, flèche par flèche (haut/bas : axe y de la grille, gauche/droite : axe x). */
async function cursorTo(page: Page, t: P): Promise<void> {
  if (!(await cursor(page))) await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 40; i++) {
    const c = (await cursor(page)) as P;
    if (c.x === t.x && c.y === t.y) return;
    if (c.x !== t.x) await page.keyboard.press(c.x < t.x ? 'ArrowRight' : 'ArrowLeft');
    else await page.keyboard.press(c.y < t.y ? 'ArrowDown' : 'ArrowUp');
  }
  throw new Error(`curseur bloqué avant ${t.x},${t.y}`);
}

async function selectUnit(page: Page, id: string): Promise<void> {
  if ((await selected(page)) === id) return;
  const pos = await kev<P>(page, `(k) => k.state().units.find((u) => u.id === ${JSON.stringify(id)}).pos`);
  await cursorTo(page, pos);
  await page.keyboard.press('Enter');
  await expect.poll(() => selected(page)).toBe(id);
}

/** Joue au clavier l'action que l'IA choisirait pour les héros. */
async function playAction(page: Page, a: Act): Promise<void> {
  if (a.type === 'endPhase') {
    await page.keyboard.press('f');
    if ((await kev<string>(page, '(k) => k.state().phase')) === 'heros') await page.keyboard.press('f');
    return;
  }
  await selectUnit(page, a.unitId as string);
  if (a.type === 'move') {
    await cursorTo(page, a.to as P);
    await page.keyboard.press('Enter');
  } else if (a.type === 'wait') {
    await page.keyboard.press('Space');
  } else if (a.type === 'skill') {
    const slot = await kev<number>(page, `(k) => k.state().units.find((u) => u.id === ${JSON.stringify(a.unitId)}).skills.indexOf(${JSON.stringify(a.skillId)})`);
    await page.keyboard.press(String(slot + 1));
    await expect.poll(() => kev<string>(page, '(k) => k.app.battle.sel.mode')).toBe('target');
    await cursorTo(page, a.target as P);
    // Entrée vise la case (aperçu), puis Entrée confirme ; une cible unique est déjà visée.
    if (!(await kev<P | null>(page, '(k) => k.app.battle.sel.pending'))) await page.keyboard.press('Enter');
    await expect(page.getByTestId('confirmer')).toBeVisible();
    await page.keyboard.press('Enter');
  }
}

test.describe('curseur du plateau au clavier', () => {
  test.skip(({ isMobile }) => isMobile, 'Commandes au clavier (bureau)');

  test('les flèches font apparaître puis avancer le curseur, Entrée sélectionne et déplace un héros', async ({ page }) => {
    await firstBattle(page);
    expect(await cursor(page)).toBeNull();
    // Première flèche : le curseur apparaît sur un héros, sans bouger.
    await page.keyboard.press('ArrowRight');
    const start = (await cursor(page)) as P;
    const brune = await kev<P>(page, '(k) => k.state().units.find((u) => u.id === "brune").pos');
    await cursorTo(page, brune);
    await page.keyboard.press('Enter');
    await expect(page.locator('.unit-name')).toContainText('Brune');
    expect(start).not.toBeNull();
    // Une case turquoise atteignable, choisie au clavier.
    const dest = await kev<P>(page, `(k) => {
      const b = k.app.battle; const keys = [...b.renderer.hl.move];
      const u = b.unit; const far = keys.map((n) => ({ x: n % 1000, y: Math.floor(n / 1000) }))
        .filter((p) => p.x !== u.pos.x || p.y !== u.pos.y);
      return far[0];
    }`);
    await cursorTo(page, dest);
    await page.keyboard.press('Enter');
    await idle(page);
    expect(await kev<P>(page, '(k) => k.state().units.find((u) => u.id === "brune").pos')).toEqual(dest);
    // Le curseur reste sur le héros déplacé ; Z annule le déplacement.
    expect(await cursor(page)).toEqual(dest);
    await page.keyboard.press('z');
    await idle(page);
    expect(await kev<P>(page, '(k) => k.state().units.find((u) => u.id === "brune").pos')).toEqual(brune);
  });

  test('le curseur ne sort pas de la carte et la vue le suit', async ({ page }) => {
    await firstBattle(page);
    await page.keyboard.press('ArrowUp');
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowUp');
    expect((await cursor(page))?.y).toBe(0);
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowLeft');
    expect((await cursor(page))?.x).toBe(0);
    // La case du curseur reste dans la zone utile de l'écran.
    const inView = await kev<boolean>(page, `(k) => {
      const r = k.app.battle.renderer; const c = k.app.battle.sel.cursor; const s = r.camera.toScreen(r.worldOf(c)); const v = r.camera.view;
      return s.x >= v.left && s.x <= v.left + v.width && s.y >= v.top && s.y <= v.top + v.height;
    }`);
    expect(inView).toBe(true);
    // Un toucher (ou un clic) efface le curseur : on revient au jeu à la souris.
    await page.mouse.click(640, 360);
    expect(await cursor(page)).toBeNull();
  });

  test('choisir une compétence au clavier pose le curseur sur la cible la plus proche ; Échap revient', async ({ page }) => {
    await firstBattle(page);
    await page.keyboard.press('ArrowUp');
    await selectUnit(page, 'isko');
    await page.keyboard.press('1');
    expect(await kev<string>(page, '(k) => k.app.battle.sel.mode')).toBe('target');
    const c = (await cursor(page)) as P;
    const targetable = await kev<boolean>(page, `(k) => k.app.battle.renderer.hl.targetable.has(${c.y} * 1000 + ${c.x}) || k.app.battle.sel.pending !== null`);
    // Sans cible à portée, le curseur reste où il était ; sinon il est sur une cible orange.
    const any = await kev<number>(page, '(k) => k.app.battle.renderer.hl.targetable.size');
    if (any > 0) expect(targetable).toBe(true);
    await page.keyboard.press('Escape');
    expect(await kev<string>(page, '(k) => k.app.battle.sel.mode')).toBe('unit');
  });

  test('F finit le tour (deux fois si des héros peuvent encore agir)', async ({ page }) => {
    await firstBattle(page);
    await page.keyboard.press('f');
    expect(await kev<string>(page, '(k) => k.state().phase')).toBe('heros');
    await page.keyboard.press('f');
    await expect.poll(() => kev<string>(page, '(k) => k.state().phase')).not.toBe('heros');
  });

  test('mission 1 gagnée entièrement au clavier, sans souris', async ({ page }) => {
    test.setTimeout(240_000);
    await firstBattle(page);
    const settled = () => kev<boolean>(page, '(k) => k.screen() !== "combat" || !!k.state().outcome || k.app.battle.mode !== "busy"');
    for (let n = 0; n < 300; n++) {
      await expect.poll(settled, { timeout: 60_000 }).toBe(true);
      if ((await kev<string>(page, '(k) => k.screen()')) !== 'combat') break;
      if (await kev<string | null>(page, '(k) => k.state().outcome')) break;
      if ((await kev<string>(page, '(k) => k.state().phase')) !== 'heros') {
        await expect.poll(() => kev<string>(page, '(k) => k.screen() !== "combat" ? "fin" : k.state().outcome ?? k.state().phase'), { timeout: 60_000 }).not.toBe('rouille');
        continue;
      }
      const [a] = await kev<Act[]>(page, '(k) => k.plan()');
      await playAction(page, a as Act);
    }
    // Bilan de victoire : la mission a été gagnée sans un seul clic.
    await expect(page.locator('[data-testid=resultats].win')).toBeVisible({ timeout: 15_000 });
    expect(await kev<number>(page, '(k) => k.data().missions.m1?.stars ?? 0')).toBeGreaterThan(0);
  });
});
