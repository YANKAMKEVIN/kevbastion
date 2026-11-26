import type { Pt } from '../render/iso';

export interface PointerHandlers {
  tap(p: Pt): void;
  hover(p: Pt | null): void;
  pan(dx: number, dy: number): void;
  zoom(center: Pt, factor: number): void;
}

/** Gestes unifiés souris + tactile : toucher, glisser pour déplacer, pincer / molette pour zoomer. */
export function attachPointer(el: HTMLElement, h: PointerHandlers): () => void {
  const pts = new Map<number, Pt>();
  let down: Pt | null = null;
  let moved = false;
  let lastDist = 0;
  const rel = (e: PointerEvent | WheelEvent): Pt => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: PointerEvent) => {
    el.setPointerCapture(e.pointerId);
    const p = rel(e);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      down = p;
      moved = false;
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()] as [Pt, Pt];
      lastDist = Math.hypot(a.x - b.x, a.y - b.y);
      moved = true;
    }
  };
  const onMove = (e: PointerEvent) => {
    const p = rel(e);
    if (!pts.has(e.pointerId)) {
      if (e.pointerType === 'mouse') h.hover(p);
      return;
    }
    const prev = pts.get(e.pointerId) as Pt;
    pts.set(e.pointerId, p);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()] as [Pt, Pt];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist > 0) h.zoom({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d / lastDist);
      h.pan((p.x - prev.x) / 2, (p.y - prev.y) / 2);
      lastDist = d;
      return;
    }
    if (down && Math.hypot(p.x - down.x, p.y - down.y) > 10) moved = true;
    if (moved) h.pan(p.x - prev.x, p.y - prev.y);
    else if (e.pointerType === 'mouse') h.hover(p);
  };
  const onUp = (e: PointerEvent) => {
    const p = rel(e);
    const wasSingle = pts.size === 1;
    pts.delete(e.pointerId);
    if (wasSingle && !moved && down) h.tap(p);
    if (pts.size === 0) {
      down = null;
      lastDist = 0;
    }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    h.zoom(rel(e), e.deltaY < 0 ? 1.1 : 1 / 1.1);
  };
  const onLeave = () => h.hover(null);
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    el.removeEventListener('pointerleave', onLeave);
    el.removeEventListener('wheel', onWheel);
  };
}
