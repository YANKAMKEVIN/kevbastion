import type { App } from '../app';

/** Accès réservé aux tests de bout en bout (Playwright). */
export function installTestHook(app: App): void {
  (window as unknown as { __KEV__: unknown }).__KEV__ = {
    app,
    screen: () => app.screen,
    state: () => app.battle?.state ?? null,
    data: () => app.data,
    setAutoplay: (on: boolean, speed = 6) => {
      app.autoplay = on;
      app.testSpeed = on ? speed : 0;
      if (on) app.battle?.kick();
    },
  };
}
