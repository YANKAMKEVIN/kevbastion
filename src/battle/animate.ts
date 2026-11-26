import { audio, type SfxName } from '../audio/sfx';
import { getSkill } from '../core/skills';
import type { BattleEvent, BattleState, Pos, StatusKind, Unit } from '../core/types';
import type { BoardRenderer } from '../render/board';
import { ease } from '../render/fx';
import type { Pt } from '../render/iso';

const STATUS_LABEL: Record<StatusKind, string> = {
  provoque: 'Provoqué', etourdi: 'Étourdi', brulure: 'Brûlure', garde: 'Garde', inspire: 'Inspiré', hate: 'Hâte',
};

const SKILL_COLOR: Record<string, string> = {
  physique: '#FFE3A3', magie: '#7FE7F0', soin: '#9CF29A', soutien: '#F2B544', appel: '#C266FF',
};

function unit(state: BattleState, id: string): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

function face(r: BoardRenderer, id: string, to: Pt): void {
  const v = r.visuals.get(id);
  if (!v) return;
  if (Math.abs(to.x - v.x) > 2) v.facing = to.x > v.x ? 1 : -1;
}

/** Joue visuellement une suite d'événements du moteur. */
export async function animateEvents(r: BoardRenderer, state: BattleState, events: BattleEvent[], onBanner: (e: BattleEvent) => void): Promise<void> {
  for (const e of events) {
    switch (e.type) {
      case 'moved':
        await animateMove(r, e.unitId, e.path);
        break;
      case 'skill':
        await animateSkill(r, state, e.unitId, e.skillId, e.target);
        break;
      case 'damaged': {
        const v = r.visuals.get(e.unitId);
        const u = unit(state, e.unitId);
        if (!v || !u) break;
        const head = { x: v.x, y: v.y - 90 };
        r.fx.float(head, `-${e.amount}`, u.team === 'heros' ? '#FF8A6B' : '#FFE3A3', e.amount >= 12 ? 44 : 36);
        if (e.tags.length > 0 && !e.tags.includes('Brûlure')) r.fx.float({ x: v.x, y: v.y - 140 }, e.tags.join(' · '), '#F4E8CF', 18);
        r.fx.burst({ x: v.x, y: v.y - 60 }, u.team === 'heros' ? '#FF6B4A' : '#C266FF', 12, 1, true);
        r.fx.addShake(e.amount >= 12 ? 7 : 3);
        audio.play(e.tags.includes('Choc') ? 'choc' : 'epee');
        void r.fx.tween(260, (k) => (v.flash = 1 - k));
        await r.fx.tween(120, (k) => (v.lift = Math.sin(k * Math.PI) * 8));
        break;
      }
      case 'healed': {
        const v = r.visuals.get(e.unitId);
        if (!v) break;
        r.fx.sparkle({ x: v.x, y: v.y - 50 }, '#9CF29A', 22);
        r.fx.float({ x: v.x, y: v.y - 100 }, `+${e.amount}`, '#9CF29A', 36);
        audio.play('soin');
        await r.fx.wait(240);
        break;
      }
      case 'pushed': {
        const v = r.visuals.get(e.unitId);
        if (!v) break;
        if (e.collided) {
          const from = r.worldOf(e.from);
          await r.fx.tween(90, (k) => (v.x = from.x + Math.sin(k * Math.PI) * 10 * v.facing * -1));
          break;
        }
        const a = r.worldOf(e.from);
        const b = r.worldOf(e.to);
        await r.fx.tween(200, (k) => {
          const t = ease.outCubic(k);
          v.x = a.x + (b.x - a.x) * t;
          v.y = a.y + (b.y - a.y) * t;
        });
        break;
      }
      case 'status': {
        const v = r.visuals.get(e.unitId);
        if (v) r.fx.float({ x: v.x, y: v.y - 160 }, STATUS_LABEL[e.status], '#F2B544', 22);
        await r.fx.wait(90);
        break;
      }
      case 'killed': {
        const v = r.visuals.get(e.unitId);
        const u = unit(state, e.unitId);
        if (!v) break;
        audio.play(u?.boss ? 'explosion' : 'mort');
        r.fx.burst({ x: v.x, y: v.y - 60 }, u?.team === 'heros' ? '#F2B544' : '#B04BFF', u?.boss ? 80 : 30, u?.boss ? 2 : 1.2, true);
        r.fx.addShake(u?.boss ? 16 : 6);
        await r.fx.tween(420, (k) => {
          v.alpha = 1 - k;
          v.lift = -k * 14;
        });
        break;
      }
      case 'spawned': {
        const u = unit(state, e.unitId);
        if (!u) break;
        const v = r.syncVisual(u);
        v.appear = 0;
        r.fx.burst({ x: v.x, y: v.y - 30 }, '#B04BFF', 20, 0.8, true);
        await r.fx.tween(300, (k) => (v.appear = ease.outBack(k)));
        v.appear = 1;
        break;
      }
      case 'phase':
      case 'outcome':
        onBanner(e);
        if (e.type === 'phase') {
          audio.play('tour');
          for (const u of state.units) {
            const v = r.visuals.get(u.id);
            if (v && u.hp > 0) v.alpha = 1;
          }
          await r.fx.wait(650);
        }
        break;
    }
  }
}

async function animateMove(r: BoardRenderer, id: string, path: Pos[]): Promise<void> {
  const v = r.visuals.get(id);
  if (!v || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const a = r.worldOf(path[i - 1] as Pos);
    const b = r.worldOf(path[i] as Pos);
    face(r, id, b);
    audio.play('pas');
    await r.fx.tween(130, (k) => {
      v.x = a.x + (b.x - a.x) * k;
      v.y = a.y + (b.y - a.y) * k;
      v.lift = Math.sin(k * Math.PI) * (Math.abs(a.y - b.y) > 40 ? 22 : 10);
    });
  }
  v.lift = 0;
}

async function animateSkill(r: BoardRenderer, state: BattleState, id: string, skillId: string, target: Pos): Promise<void> {
  const v = r.visuals.get(id);
  const skill = getSkill(skillId);
  if (!v) return;
  const to = r.worldOf(target);
  if (skill.targets !== 'soi') face(r, id, to);
  const color = SKILL_COLOR[skill.kind] ?? '#FFF';
  const sound: SfxName = skill.kind === 'magie' ? 'magie' : skill.kind === 'soin' ? 'soin' : skill.range[1] > 1 ? 'fleche' : 'epee';
  if (skill.targets === 'soi') {
    audio.play(skill.kind === 'soutien' || skill.kind === 'appel' ? 'magie' : 'choc');
    r.fx.sparkle({ x: v.x, y: v.y - 40 }, color, 26);
    await r.fx.tween(260, (k) => (v.scale = 1 + Math.sin(k * Math.PI) * 0.12));
    v.scale = 1;
    if (skill.shape === 'anneau' && skill.kind === 'physique') r.fx.addShake(8);
    return;
  }
  if (skill.range[1] <= 1) {
    const ox = v.x;
    const oy = v.y;
    audio.play(sound);
    await r.fx.tween(110, (k) => {
      v.x = ox + (to.x - ox) * 0.35 * ease.outCubic(k);
      v.y = oy + (to.y - oy) * 0.35 * ease.outCubic(k);
    });
    void r.fx.tween(160, (k) => {
      v.x = ox + (to.x - ox) * 0.35 * (1 - k);
      v.y = oy + (to.y - oy) * 0.35 * (1 - k);
    });
    return;
  }
  // Projectile en arc.
  audio.play(sound);
  const from = { x: v.x, y: v.y - 70 };
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const arc = skill.shape === 'carre' || skill.id === 'braise' || skill.id === 'geyser' ? Math.min(220, dist * 0.5) : dist * 0.12;
  await r.fx.tween(Math.min(420, 180 + dist * 0.4), (k) => {
    const x = from.x + (to.x - from.x) * k;
    const y = from.y + (to.y - 30 - from.y) * k - Math.sin(k * Math.PI) * arc;
    r.fx.particles.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.25, color, size: 6, gravity: 0, glow: true });
  });
  r.fx.burst({ x: to.x, y: to.y - 20 }, color, 14, 0.9, true);
  if (skill.shape !== 'single') {
    audio.play('explosion');
    r.fx.addShake(5);
  }
  void state;
}
