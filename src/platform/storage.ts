import type { KeyValueStore } from '../core/save';
import { memoryStore } from '../core/save';

/** localStorage si disponible (navigation privée, iframe…), sinon mémoire vive. */
export function browserStore(): KeyValueStore {
  try {
    const k = '__kev_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return memoryStore();
  }
}
