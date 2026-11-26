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

async function boot(): Promise<void> {
  const root = document.getElementById('app') as HTMLElement;
  const bar = document.getElementById('load-bar');
  await preloadCore((p) => {
    if (bar) bar.style.width = `${Math.round(p * 100)}%`;
  });
  document.getElementById('loader')?.remove();
  const app = new App(root, browserStore());
  installTestHook(app);
  app.go('titre');
}

void boot();
