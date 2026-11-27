import { HERO_ORDER } from '../data/units';
import { MISSIONS } from '../data/missions';
import { MAX_LEVEL, MAX_UPGRADE, newCampaign, type CampaignData } from './progression';
import { hashString } from './rng';
import type { BattleState, HeroId } from './types';

/** Version courante du format de sauvegarde. */
export const SAVE_VERSION = 2;
export const SAVE_KEY = 'kevbastion.save';
export const BACKUP_KEY = 'kevbastion.save.bak';

export interface SaveEnvelope {
  /** Identifiant interne historique (le jeu s’appelait Kevbastion) : conservé pour garder les sauvegardes existantes. */
  game: 'kevbastion';
  version: number;
  savedAt: string;
  checksum: number;
  data: unknown;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadResult =
  | { status: 'nouvelle'; data: CampaignData }
  | { status: 'ok'; data: CampaignData; migratedFrom?: number }
  | { status: 'restauree'; data: CampaignData; reason: string };

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** Migrations successives : MIGRATIONS[n] transforme la version n en n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (d) => {
    // v1 → v2 : « gold » devient « eclats », ajout des statistiques et du tutoriel.
    const { gold, ...rest } = d as { gold?: number } & Record<string, unknown>;
    return {
      ...rest,
      eclats: typeof gold === 'number' ? gold : 0,
      stats: { victories: 0, defeats: 0, kills: 0, playSeconds: 0 },
      seenTutorial: true,
    };
  },
};

export function checksumOf(data: unknown): number {
  return hashString(JSON.stringify(data));
}

export function serialize(data: CampaignData, now = new Date()): string {
  const env: SaveEnvelope = { game: 'kevbastion', version: SAVE_VERSION, savedAt: now.toISOString(), checksum: checksumOf(data), data };
  return JSON.stringify(env);
}

const clampInt = (v: unknown, min: number, max: number, dflt: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : dflt;

function isBattle(v: unknown): v is BattleState {
  if (!v || typeof v !== 'object') return false;
  const b = v as Partial<BattleState>;
  return (
    typeof b.missionId === 'string' &&
    MISSIONS.some((m) => m.id === b.missionId) &&
    Array.isArray(b.units) &&
    !!b.map &&
    Array.isArray(b.map.tiles) &&
    typeof b.turn === 'number' &&
    (b.phase === 'heros' || b.phase === 'rouille')
  );
}

/** Reconstruit une campagne saine champ par champ (les valeurs invalides reprennent leur défaut). */
export function sanitize(raw: unknown): CampaignData {
  const base = newCampaign();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const heroes = (r.heroes ?? {}) as Record<string, Record<string, unknown>>;
  for (const h of HERO_ORDER) {
    const src = heroes[h];
    if (!src) continue;
    const up = (src.upgrades ?? {}) as Record<string, unknown>;
    base.heroes[h] = {
      level: clampInt(src.level, 1, MAX_LEVEL, 1),
      xp: clampInt(src.xp, 0, 99, 0),
      upgrades: {
        vigueur: clampInt(up.vigueur, 0, MAX_UPGRADE, 0),
        force: clampInt(up.force, 0, MAX_UPGRADE, 0),
        armure: clampInt(up.armure, 0, MAX_UPGRADE, 0),
      },
    };
  }
  const isHero = (x: unknown): x is HeroId => typeof x === 'string' && (HERO_ORDER as string[]).includes(x);
  if (Array.isArray(r.unlocked)) {
    const u = r.unlocked.filter(isHero);
    base.unlocked = [...new Set<HeroId>(['brune', 'isko', ...u])];
  }
  if (Array.isArray(r.squad)) {
    const s = [...new Set(r.squad.filter(isHero))].filter((h) => base.unlocked.includes(h));
    if (s.length > 0) base.squad = s.slice(0, 4);
  }
  const missions = (r.missions ?? {}) as Record<string, Record<string, unknown>>;
  for (const m of MISSIONS) {
    const rec = missions[m.id];
    if (!rec) continue;
    base.missions[m.id] = {
      completed: rec.completed === true,
      stars: clampInt(rec.stars, 0, 3, 0),
      bestTurns: typeof rec.bestTurns === 'number' ? clampInt(rec.bestTurns, 1, 99, 99) : null,
    };
  }
  base.eclats = clampInt(r.eclats, 0, 999999, 0);
  const st = (r.settings ?? {}) as Record<string, unknown>;
  base.settings = {
    volume: typeof st.volume === 'number' ? Math.min(1, Math.max(0, st.volume)) : base.settings.volume,
    music: typeof st.music === 'number' ? Math.min(1, Math.max(0, st.music)) : base.settings.music,
    speed: st.speed === 2 || st.speed === 3 ? st.speed : 1,
    difficulty: st.difficulty === 'facile' || st.difficulty === 'difficile' ? st.difficulty : 'normal',
    showGrid: st.showGrid !== false,
  };
  const stats = (r.stats ?? {}) as Record<string, unknown>;
  base.stats = {
    victories: clampInt(stats.victories, 0, 1e6, 0),
    defeats: clampInt(stats.defeats, 0, 1e6, 0),
    kills: clampInt(stats.kills, 0, 1e7, 0),
    playSeconds: clampInt(stats.playSeconds, 0, 1e9, 0),
  };
  base.battle = isBattle(r.battle) ? r.battle : null;
  base.seenTutorial = r.seenTutorial === true;
  return base;
}

/** Décode une sauvegarde ; lève une erreur si elle est corrompue. */
export function deserialize(text: string): { data: CampaignData; migratedFrom?: number } {
  const env = JSON.parse(text) as Partial<SaveEnvelope>;
  if (env.game !== 'kevbastion') throw new Error('Pas une sauvegarde Rempart');
  if (typeof env.version !== 'number' || env.version < 1) throw new Error('Version invalide');
  if (env.version > SAVE_VERSION) throw new Error('Sauvegarde d’une version plus récente');
  if (env.checksum !== checksumOf(env.data)) throw new Error('Somme de contrôle invalide');
  let data = env.data as Record<string, unknown>;
  for (let v = env.version; v < SAVE_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`Migration manquante depuis la v${v}`);
    data = m(data);
  }
  const out = { data: sanitize(data) };
  return env.version < SAVE_VERSION ? { ...out, migratedFrom: env.version } : out;
}

/** Charge la sauvegarde principale, ou la copie de secours si elle est abîmée. */
export function loadCampaign(store: KeyValueStore): LoadResult {
  let main: string | null = null;
  try {
    main = store.getItem(SAVE_KEY);
  } catch {
    return { status: 'nouvelle', data: newCampaign() };
  }
  if (!main) {
    const bak = safeGet(store, BACKUP_KEY);
    if (!bak) return { status: 'nouvelle', data: newCampaign() };
    try {
      return { status: 'restauree', data: deserialize(bak).data, reason: 'Sauvegarde principale absente' };
    } catch {
      return { status: 'nouvelle', data: newCampaign() };
    }
  }
  try {
    const r = deserialize(main);
    return r.migratedFrom ? { status: 'ok', data: r.data, migratedFrom: r.migratedFrom } : { status: 'ok', data: r.data };
  } catch (e) {
    const bak = safeGet(store, BACKUP_KEY);
    if (bak) {
      try {
        return { status: 'restauree', data: deserialize(bak).data, reason: (e as Error).message };
      } catch {
        /* les deux sont abîmées */
      }
    }
    return { status: 'restauree', data: newCampaign(), reason: (e as Error).message };
  }
}

function safeGet(store: KeyValueStore, k: string): string | null {
  try {
    return store.getItem(k);
  } catch {
    return null;
  }
}

/** Écrit la sauvegarde ; l'ancienne version valide devient la copie de secours. */
export function saveCampaign(store: KeyValueStore, data: CampaignData): boolean {
  try {
    const text = serialize(data);
    const prev = store.getItem(SAVE_KEY);
    if (prev) {
      try {
        deserialize(prev);
        store.setItem(BACKUP_KEY, prev);
      } catch {
        /* on ne sauvegarde pas une copie corrompue */
      }
    }
    store.setItem(SAVE_KEY, text);
    return true;
  } catch {
    return false;
  }
}

export function memoryStore(): KeyValueStore & { dump(): Record<string, string> } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}
