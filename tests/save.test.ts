import { describe, expect, it } from 'vitest';
import { newCampaign } from '../src/core/progression';
import {
  BACKUP_KEY, SAVE_KEY, SAVE_VERSION, checksumOf, deserialize, loadCampaign, memoryStore, sanitize, saveCampaign, serialize,
} from '../src/core/save';
import { missionBattle } from './fixtures';

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const d = newCampaign();
    d.eclats = 321;
    d.heroes.brune.level = 4;
    d.missions.m1 = { completed: true, stars: 2, bestTurns: 6 };
    d.battle = missionBattle('m3');
    const back = deserialize(serialize(d)).data;
    expect(back).toEqual(d);
  });
  it('enveloppe versionnée avec somme de contrôle', () => {
    const env = JSON.parse(serialize(newCampaign()));
    expect(env.version).toBe(SAVE_VERSION);
    expect(env.game).toBe('kevbastion');
    expect(env.checksum).toBe(checksumOf(env.data));
  });
  it('détecte une modification frauduleuse', () => {
    const env = JSON.parse(serialize(newCampaign()));
    env.data.eclats = 999999;
    expect(() => deserialize(JSON.stringify(env))).toThrow(/contrôle/);
  });
  it('refuse une version future et un autre jeu', () => {
    const env = JSON.parse(serialize(newCampaign()));
    expect(() => deserialize(JSON.stringify({ ...env, version: SAVE_VERSION + 1 }))).toThrow();
    expect(() => deserialize(JSON.stringify({ ...env, game: 'autre' }))).toThrow();
  });
  it('migre une sauvegarde v1', () => {
    const v1 = { heroes: { brune: { level: 3, xp: 10, upgrades: { vigueur: 1, force: 0, armure: 0 } } }, unlocked: ['brune', 'isko'], missions: { m1: { completed: true, stars: 3, bestTurns: 4 } }, gold: 77, squad: ['brune', 'isko'], settings: {}, battle: null };
    const text = JSON.stringify({ game: 'kevbastion', version: 1, savedAt: '', checksum: checksumOf(v1), data: v1 });
    const r = deserialize(text);
    expect(r.migratedFrom).toBe(1);
    expect(r.data.eclats).toBe(77);
    expect(r.data.heroes.brune.level).toBe(3);
    expect(r.data.seenTutorial).toBe(true);
  });
  it('assainit les valeurs aberrantes', () => {
    const d = sanitize({ heroes: { brune: { level: 999, xp: -5, upgrades: { force: 42 } } }, eclats: -10, unlocked: ['brune', 'pirate'], squad: ['pirate'], settings: { volume: 9, speed: 7, difficulty: 'cauchemar' }, battle: { nimporte: 1 } });
    expect(d.heroes.brune.level).toBe(12);
    expect(d.heroes.brune.xp).toBe(0);
    expect(d.heroes.brune.upgrades.force).toBe(3);
    expect(d.eclats).toBe(0);
    expect(d.unlocked).toEqual(['brune', 'isko']);
    expect(d.squad).toEqual(['brune', 'isko']);
    expect(d.settings.volume).toBe(1);
    expect(d.settings.speed).toBe(1);
    expect(d.settings.difficulty).toBe('normal');
    expect(d.battle).toBeNull();
  });
  it('sanitize tolère n’importe quoi', () => {
    for (const junk of [null, 42, 'x', [], { heroes: 'non' }]) expect(sanitize(junk).unlocked).toContain('brune');
  });
});

describe('stockage', () => {
  it('nouvelle partie quand rien n’est stocké', () => {
    expect(loadCampaign(memoryStore()).status).toBe('nouvelle');
  });
  it('sauvegarde puis recharge', () => {
    const s = memoryStore();
    const d = newCampaign();
    d.eclats = 50;
    expect(saveCampaign(s, d)).toBe(true);
    const r = loadCampaign(s);
    expect(r.status).toBe('ok');
    expect(r.data.eclats).toBe(50);
  });
  it('garde la version précédente comme copie de secours', () => {
    const s = memoryStore();
    const d = newCampaign();
    d.eclats = 1;
    saveCampaign(s, d);
    d.eclats = 2;
    saveCampaign(s, d);
    expect(deserialize(s.getItem(BACKUP_KEY)!).data.eclats).toBe(1);
  });
  it('restaure la copie de secours si la principale est corrompue', () => {
    const s = memoryStore();
    const d = newCampaign();
    d.eclats = 10;
    saveCampaign(s, d);
    d.eclats = 20;
    saveCampaign(s, d);
    s.setItem(SAVE_KEY, '{corrompu');
    const r = loadCampaign(s);
    expect(r.status).toBe('restauree');
    expect(r.data.eclats).toBe(10);
  });
  it('principale absente : on prend la copie de secours', () => {
    const s = memoryStore();
    const d = newCampaign();
    saveCampaign(s, d);
    saveCampaign(s, d);
    s.removeItem(SAVE_KEY);
    expect(loadCampaign(s).status).toBe('restauree');
  });
  it('tout est corrompu : nouvelle campagne sans planter', () => {
    const s = memoryStore();
    s.setItem(SAVE_KEY, 'x');
    s.setItem(BACKUP_KEY, 'y');
    const r = loadCampaign(s);
    expect(r.status).toBe('restauree');
    expect(r.data.eclats).toBe(0);
  });
  it('un stockage qui lève des erreurs ne fait pas planter', () => {
    const broken = { getItem: () => { throw new Error('quota'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => undefined };
    expect(loadCampaign(broken).status).toBe('nouvelle');
    expect(saveCampaign(broken, newCampaign())).toBe(false);
  });
});
