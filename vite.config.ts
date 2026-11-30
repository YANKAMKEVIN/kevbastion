import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  test: {
    include: process.env.SIM ? ['tools/**/*.test.ts'] : ['tests/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text', 'json-summary'],
      // Code testable sans navigateur : moteur, données, logique de combat et de rendu pure.
      // L'interface (écrans, HUD, dessin du canevas) est couverte par les tests de bout en bout Playwright.
      include: ['src/core/**', 'src/data/**', 'src/battle/{cursor,highlights,info,keys,loop,pause,preview}.ts', 'src/platform/gamepad.ts'],
      exclude: ['src/core/types.ts'],
      // Seuils bloquants en CI, quelques points sous la mesure actuelle pour éviter les faux échecs.
      thresholds: {
        lines: 96,
        statements: 96,
        functions: 96,
        branches: 89,
        'src/core/**': { lines: 97, statements: 97, functions: 97, branches: 90 },
      },
    },
  },
});
