import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/900.css';
import './styles.css';
import { App } from './app';
import { browserStore } from './platform/storage';
import { preloadCore } from './render/assets';
import { installTestHook } from './platform/testhook';
import { initNatif } from './native/natif';
import { attachGamepad } from './platform/padloop';
import { padAction } from './ui/padnav';

// Une illustration absente ne doit jamais afficher l'icône d'image cassée.
document.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLImageElement) e.target.classList.add('missing');
  },
  true,
);

async function boot(): Promise<void> {
  const root = document.getElementById('app') as HTMLElement;
  const bar = document.getElementById('load-bar');
  await preloadCore((p) => {
    if (bar) bar.style.width = `${Math.round(p * 100)}%`;
  });
  document.getElementById('loader')?.remove();
  const app = new App(root, browserStore());
  installTestHook(app);
  initNatif(app);
  attachGamepad((b) => padAction(b, app));
  app.go('titre');
}

void boot();
