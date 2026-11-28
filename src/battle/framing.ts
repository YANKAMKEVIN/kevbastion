import { livingUnits } from '../core/battle';
import type { BattleState } from '../core/types';
import type { BoardRenderer } from '../render/board';

/** Cadrage initial ; en portrait étroit on zoome sur l'escouade pour garder des cases lisibles au doigt. */
export function fitBoard(renderer: BoardRenderer, state: BattleState): void {
  const cam = renderer.camera;
  cam.fit(renderer.bounds());
  if (cam.view.width / cam.view.height < 0.8) {
    cam.zoom = Math.min(cam.maxZoom, cam.zoom * 1.45);
    const heroes = livingUnits(state, 'heros');
    const all = heroes.length > 0 ? heroes : state.units;
    const pts = all.map((u) => renderer.worldOf(u.pos));
    const cx = pts.reduce((a, p) => a + p.x, 0) / Math.max(1, pts.length);
    const cy = pts.reduce((a, p) => a + p.y, 0) / Math.max(1, pts.length);
    cam.x = cam.x * 0.4 + cx * 0.6;
    cam.y = cam.y * 0.4 + cy * 0.6;
    cam.clamp(renderer.bounds());
  }
}
