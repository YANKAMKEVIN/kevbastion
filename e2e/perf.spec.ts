import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { freshStart, kev } from './helpers';

interface Perf {
  draws: number;
  samples: number;
  meanMs: number;
  p95Ms: number;
  maxMs: number;
}

/**
 * Mesure automatisée du rendu pendant un vrai combat animé (IA des deux côtés, vitesse normale).
 * Sur le projet mobile, le processeur est ralenti ×4 pour approcher un téléphone milieu de gamme.
 * Les chiffres sont joints au rapport et écrits dans perf.json (artefact de la CI).
 */
test('mesure du rendu pendant un combat animé', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'Mesures via le protocole Chromium');
  const mobile = info.project.name === 'mobile';
  const cdp = await page.context().newCDPSession(page);
  await freshStart(page);
  await page.getByTestId('nouvelle-partie').click();
  await page.getByTestId('lancer').click();
  await page.getByTestId('passer').click();
  await page.getByTestId('tuto-ok').click();
  if (mobile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Performance.enable');
  const heap = async () => {
    const m = await cdp.send('Performance.getMetrics');
    return (m.metrics.find((x) => x.name === 'JSHeapUsedSize')?.value ?? 0) / 1e6;
  };

  // Au repos : cadence réduite.
  await page.waitForTimeout(800);
  await kev(page, '(k) => k.app.battle.loop.resetPerf()');
  const idleStart = await kev<number>(page, '(k) => k.app.battle.loop.draws');
  const heapIdle0 = await heap();
  await page.waitForTimeout(2000);
  const idleFps = ((await kev<number>(page, '(k) => k.app.battle.loop.draws')) - idleStart) / 2;
  const heapIdle1 = await heap();
  const idle = await kev<Perf>(page, '(k) => k.app.battle.loop.perf()');

  // En combat : animations en continu (mode automatique, vitesse ×1).
  await kev(page, '(k) => { k.app.autoplay = true; k.app.testSpeed = 1; k.app.battle.kick(); k.app.battle.loop.resetPerf(); }');
  const t0 = Date.now();
  const busyStart = await kev<number>(page, '(k) => k.app.battle.loop.draws');
  await page.waitForTimeout(4000);
  const busyFps = ((await kev<number>(page, '(k) => k.app.battle.loop.draws')) - busyStart) / ((Date.now() - t0) / 1000);
  const busy = await kev<Perf>(page, '(k) => k.app.battle.loop.perf()');
  await kev(page, '(k) => { k.app.autoplay = false; }');
  if (mobile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const report = {
    projet: info.project.name,
    processeur: mobile ? 'ralenti ×4' : 'normal',
    repos: { imagesParSeconde: Math.round(idleFps), dessinMoyenMs: +idle.meanMs.toFixed(2), dessinP95Ms: +idle.p95Ms.toFixed(2), tasJsMo: [+heapIdle0.toFixed(1), +heapIdle1.toFixed(1)] },
    combat: { imagesParSeconde: Math.round(busyFps), dessinMoyenMs: +busy.meanMs.toFixed(2), dessinP95Ms: +busy.p95Ms.toFixed(2), dessinMaxMs: +busy.maxMs.toFixed(2), dessins: busy.samples },
  };
  const json = JSON.stringify(report, null, 2);
  process.stdout.write(`Mesure du rendu (${info.project.name}) :\n${json}\n`);
  writeFileSync(info.outputPath('perf.json'), json);
  await info.attach('perf.json', { body: json, contentType: 'application/json' });

  // Seuils volontairement larges (machines de CI partagées) : ils attrapent une régression grossière.
  expect(idleFps).toBeLessThan(45);
  expect(busy.samples).toBeGreaterThan(30);
  expect(busyFps).toBeGreaterThan(mobile ? 15 : 30);
  expect(busy.meanMs).toBeLessThan(mobile ? 16 : 8);
  expect(busy.p95Ms).toBeLessThan(mobile ? 33 : 16);
});
