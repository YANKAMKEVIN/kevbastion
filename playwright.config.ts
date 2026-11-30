import { defineConfig, devices } from '@playwright/test';

/**
 * Port configurable (machines partagées) ; 4173 par défaut.
 * Jamais de réutilisation d'un serveur existant : un autre jeu pourrait occuper le port.
 */
const PORT = Number(process.env.PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // Captures de référence (e2e/visual.spec.ts) : mêmes fichiers en local et en CI (Linux), sans suffixe de plateforme.
  snapshotPathTemplate: 'e2e/captures/{arg}-{projectName}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    // Rendu du texte identique d'une machine à l'autre (captures de référence) : pas d'ajustement des glyphes à la grille.
    launchOptions: { args: ['--font-render-hinting=none'] },
  },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, url: `http://localhost:${PORT}`, reuseExistingServer: false, timeout: 60_000 },
  projects: [
    { name: 'bureau', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
