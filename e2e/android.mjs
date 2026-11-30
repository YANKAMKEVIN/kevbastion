/**
 * Parcours complet de l'appli Android de Rempart sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, options,
 * nouvelle partie, carte, campement, mission 1 (dialogue, tutoriel), Brune touchée puis déplacée
 * au doigt sur le plateau, bouton retour (options, campement, carte, dialogue, combat, pause,
 * titre), arrière-plan (partie enregistrée, pause au retour), paysage, cadence d'images, sortie.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const T = (id) => `[data-testid="${id}"]`;
const brune = (page) => page.evaluate(() => { const p = window.__KEV__.state().units.find((u) => u.id === 'brune').pos; return `${p.x},${p.y}`; });

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
/** Écran `nom`, sans fenêtre ni dialogue par-dessus. */
const auCalme = (nom) => window.__KEV__.screen() === nom && !document.querySelector('.modal-wrap, .dialogue');
/** Menu de pause du combat ouvert. */
const enPause = () => window.__KEV__.screen() === 'combat' && !!document.querySelector('[data-testid="reprendre-combat"]');

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (sel.startsWith('text=') || (await page.evaluate((s) => !!document.querySelector(s), sel))) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Toucher réel au centre d'une case du plateau. */
async function toucherCase(page, x, y) {
  const p = await page.evaluate(([tx, ty]) => { const r = window.__KEV__.app.battle.renderer; const c = window.__KEV__.app.battle.canvas.getBoundingClientRect(); const s = r.camera.toScreen(r.worldOf({ x: tx, y: ty })); return { x: s.x + c.x, y: s.y + c.y }; }, [x, y]);
  const e = await screenPoint(page, p.x, p.y);
  console.log(`      toucher la case ${x},${y} à ${e.x},${e.y} px`);
  await sh(`input tap ${e.x} ${e.y}`);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__KEV__?.screen() === 'titre' && !!document.querySelector('[data-testid="nouvelle-partie"]') && !document.getElementById('loader'), 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['900 20px Cinzel', '700 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Cinzel', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVBASTION natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Options au doigt depuis le titre ; le retour les referme.
  await toucherVers(page, 'text=Options', 'options au toucher', () => !!document.querySelector('.modal-wrap'));
  await retourVers(page, 'retour sur les options : elles se ferment (on reste au titre)', auCalme, 'titre');

  // Nouvelle partie : la carte de l'archipel ; le retour ramène au titre.
  await toucherVers(page, T('nouvelle-partie'), 'nouvelle partie : carte', auCalme, 'carte');
  await retourVers(page, 'retour sur la carte : titre', auCalme, 'titre');
  await toucherVers(page, T('nouvelle-partie'), 'de nouveau sur la carte', () => window.__KEV__.screen() === 'carte' || !!document.querySelector('[data-testid="confirmer-modal"]'));
  if (await page.evaluate(() => !!document.querySelector('[data-testid="confirmer-modal"]'))) await toucherVers(page, T('confirmer-modal'), 'nouvelle partie confirmée', auCalme, 'carte');
  await shot('2-carte');

  // Campement (escouade) ; le retour ramène à la carte.
  await toucherVers(page, T('escouade'), 'campement au toucher', auCalme, 'camp');
  await retourVers(page, 'retour au campement : carte', auCalme, 'carte');

  // Mission 1 : dialogue d'introduction (le retour le passe), puis le tutoriel, fermé au doigt.
  await toucherVers(page, T('lancer'), 'mission 1 : dialogue d’introduction', () => window.__KEV__.screen() === 'combat' && !!document.querySelector('.dialogue'));
  await shot('3-dialogue');
  await retourVers(page, 'retour sur le dialogue : il passe au tutoriel', () => !!document.querySelector('[data-testid="tuto-ok"]'));
  await toucherVers(page, T('tuto-ok'), 'tutoriel fermé au doigt : le combat commence', auCalme, 'combat');
  await sleep(1500);

  // Brune touchée puis déplacée au doigt.
  const p0 = await brune(page);
  for (let essai = 1; essai <= 3 && !(await page.evaluate(() => window.__KEV__.app.battle.sel.selected === 'brune')); essai++) {
    await toucherCase(page, 2, 6);
    await sleep(1200);
  }
  check(await page.evaluate(() => window.__KEV__.app.battle.sel.selected === 'brune'), 'Brune sélectionnée au doigt sur le plateau');
  for (let essai = 1; essai <= 3 && (await brune(page)) === p0; essai++) {
    await toucherCase(page, 4, 6);
    await sleep(1500);
  }
  const p1 = await brune(page);
  if (!check(p1 === '4,6', `Brune déplacée au doigt (${p0} → ${p1})`)) await diag('déplacement');
  await page.waitForFunction(() => window.__KEV__.app.battle.mode !== 'busy', null, { timeout: 15000 }).catch(() => {});
  await shot('4-combat');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en combat : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur)`);

  // Bouton retour en combat : il annule d'abord la sélection, puis ouvre la pause (l'appli ne se ferme pas).
  for (let i = 0; i < 3 && !(await page.evaluate(enPause)); i++) {
    await back();
    await sleep(1200);
  }
  if (!check(await page.evaluate(enPause), "retour en combat : pause (l'appli ne se ferme pas)")) await diag('pause au retour');
  await shot('5-pause');
  await retourVers(page, 'retour sur la pause : le combat reprend', auCalme, 'combat');

  // Arrière-plan (bouton accueil) : partie enregistrée, pause au retour.
  await page.evaluate(() => localStorage.removeItem('kevbastion.save'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => (localStorage.getItem('kevbastion.save') || '').length > 20);
  const pause = await page.evaluate(enPause);
  if (!check(sauve && pause, `après un passage en arrière-plan : partie enregistrée (${sauve}) et en pause (${pause})`)) await diag('après accueil');
  if (!pause) await back();

  // Paysage (téléphone tenu à l'horizontale), en pause : fenêtre entière.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const btns = [...document.querySelectorAll('.modal .modal-btns button')];
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, menu: btns.length === 4 && btns.every(inside) };
  });
  check(land.landscape && !land.overflow && land.menu, `paysage : menu de pause entier à l'écran (${JSON.stringify(land)})`);
  await shot('6-paysage');
  await rotate(page, 0);

  // « Quitter le combat » au doigt : la carte ; retour : le titre ; retour : l'appli se ferme.
  await toucherVers(page, T('quitter'), '« Quitter le combat » au doigt : la carte', auCalme, 'carte');
  await retourVers(page, 'retour sur la carte : titre', auCalme, 'titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
