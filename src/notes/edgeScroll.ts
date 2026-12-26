// M09 (ADR 0027): while a card is dragged near the top or bottom of the window
// the page scrolls, faster the closer the pointer is to the edge. Sizes and
// speed live in layout.json `drag.edge`.
import { flushSync } from 'react-dom';

export type EdgeSettings = {
  zonePx: number;
  maxPxPerSec: number;
  /** Longest step one frame may cover, so a stalled tab does not jump on its next frame. */
  maxFrameMs: number;
};

/**
 * Scroll speed in px/s for a pointer at `y`: negative up, positive down, 0
 * outside both zones. An edge only counts once the pointer has moved towards
 * it since the press at `from`, so a card picked up there does not run away.
 */
export function edgeSpeed(y: number, from: number, view: { top: number; bottom: number }, s: EdgeSettings): number {
  const speed = (depth: number) => Math.min(1, depth / s.zonePx) * s.maxPxPerSec;
  const above = view.top + s.zonePx - y;
  const below = y - (view.bottom - s.zonePx);
  if (y < from && above > 0) return -speed(above);
  if (y > from && below > 0) return speed(below);
  return 0;
}

type Options = {
  settings: EdgeSettings;
  /** Bottom of whatever covers the top of the window (the header). */
  top: () => number;
  /** Height of whatever covers the bottom of the window (the event label). */
  foot: () => number;
  /** Where the pointer is and where it was pressed, in window coordinates. */
  pointer: () => { y: number; from: number };
  /** Called after the page scrolled, by us or by a wheel, so the card stays under the pointer. */
  onScroll: () => void;
};

/** Runs until the returned function is called. */
export function startEdgeScroll({ settings, top, foot, pointer, onScroll }: Options): () => void {
  const page = document.documentElement;
  // Read once: the dragged card hangs below the last row and makes the page
  // taller, so a limit read during the drag would never be reached.
  const limit = Math.max(window.scrollY, page.scrollHeight - page.clientHeight);
  let last = performance.now();
  let rest = 0; // the part of a pixel the browser would drop
  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(Math.max(now - last, 0), settings.maxFrameMs);
    last = now;
    const { y, from } = pointer();
    const speed = edgeSpeed(y, from, { top: top(), bottom: page.clientHeight - foot() }, settings);
    rest = speed === 0 ? 0 : rest + (speed * dt) / 1000;
    const step = Math.trunc(rest);
    rest -= step;
    const before = window.scrollY;
    const to = Math.max(0, Math.min(limit, before + step));
    if (step === 0 || to === before) return;
    window.scrollTo({ top: to, behavior: 'instant' });
    // Drawn in this same frame; one frame later the card would shake.
    if (window.scrollY !== before) flushSync(onScroll);
  };
  raf = requestAnimationFrame(tick);
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('scroll', onScroll);
  };
}
