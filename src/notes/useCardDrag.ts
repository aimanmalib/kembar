// M09: drag a card to a new place with a mouse or pen. Past a small threshold
// the card follows the pointer; the card under the pointer marks where it will
// land, and the grid shows the other cards in that order while dragging.
// Dropping commits one move (one undo step); Escape cancels. The keyboard has
// Shift+J / Shift+K (shortcuts.json).
// Touch (ADR 0026): a finger that moves at once scrolls the page. A finger held
// still selects the card (W11); moving it after that drags the card instead.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import layout from '../data/layout.json';

export type Drag = { id: string; from: number; to: number; dx: number; dy: number };

type Start = { id: string; from: number; x: number; y: number; pointer: number; touch: boolean; held: boolean };

type Options = {
  /** Commits a move; without it cards cannot be dragged (search, Trash). */
  onMove?: (from: number, to: number) => void;
  /** A touch hold on a card; called again for the same card when the hold turns into a drag. */
  onHold: (id: string) => void;
};

const CARD = '[data-testid="note-card"]';
const CONTROL = 'button, input, a, [role="checkbox"], [role="dialog"]';

/** `items` with the item at `from` moved to `to`. */
export function arrayMove<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= items.length) return items;
  const next = [...items];
  const [moving] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, moving as T);
  return next;
}

export function useCardDrag(ids: string[], { onMove, onHold }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = useRef<Start | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const box = useRef<HTMLElement | null>(null);
  const swallowClick = useRef(false);
  const holdTimer = useRef(0);
  const latest = useRef({ ids, onMove, onHold });
  latest.current = { ids, onMove, onHold };

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const end = useCallback((commit: boolean) => {
    const d = dragRef.current;
    window.clearTimeout(holdTimer.current);
    start.current = null;
    if (d) {
      swallowClick.current = true;
      if (commit && d.to !== d.from) latest.current.onMove?.(d.from, d.to);
    }
    update(null);
  }, []);

  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const s = start.current;
      if (!s || e.pointerId !== s.pointer) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      const d = dragRef.current;
      if (s.touch && !s.held) {
        if (Math.hypot(dx, dy) >= layout.hold.slopPx) end(false); // a scroll, not a hold
        return;
      }
      if (!latest.current.onMove || (!d && Math.hypot(dx, dy) < layout.drag.thresholdPx)) return;
      e.preventDefault();
      if (!d) {
        window.getSelection()?.removeAllRanges(); // text the press began to select
        if (s.held) latest.current.onHold(s.id); // a drag, so take the hold's selection back
      }
      // Indexes are read in the order shown now, which already has the card at `to`.
      const shown = arrayMove(latest.current.ids, s.from, d?.to ?? s.from);
      update({ id: s.id, from: s.from, to: hovered(box.current, s.id, e, shown) ?? d?.to ?? s.from, dx, dy });
    };
    const up = (e: globalThis.PointerEvent) => {
      if (start.current?.pointer === e.pointerId) end(e.type === 'pointerup');
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !dragRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      end(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key, true);
    return () => {
      window.clearTimeout(holdTimer.current);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key, true);
    };
  }, [end]);

  /** On the grid element: once a hold is under way the finger must not scroll the
      page. Safari only honours a listener that was there before the touch began. */
  const touchRef = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const keepStill = (e: TouchEvent) => {
      if (start.current?.held && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchmove', keepStill, { passive: false });
    return () => el.removeEventListener('touchmove', keepStill);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    swallowClick.current = false;
    if (start.current) end(false); // a second finger: a pinch, not a hold
    const touch = e.pointerType === 'touch';
    if (e.button !== 0 || !e.isPrimary || (!touch && !onMove)) return;
    const target = e.target as Element;
    if (target.closest(CONTROL)) return;
    const card = target.closest<HTMLElement>(CARD);
    const id = card?.dataset.noteId;
    const from = id ? latest.current.ids.indexOf(id) : -1;
    if (!id || from < 0) return;
    box.current = e.currentTarget;
    const press: Start = { id, from, x: e.clientX, y: e.clientY, pointer: e.pointerId, touch, held: false };
    start.current = press;
    if (!touch) return;
    holdTimer.current = window.setTimeout(() => {
      press.held = true;
      swallowClick.current = true;
      latest.current.onHold(id);
    }, layout.hold.ms);
  };

  /** Android opens its own menu on a long press; the hold selects instead. */
  const onContextMenu = (e: { preventDefault(): void }) => {
    if (start.current?.touch) e.preventDefault();
  };

  /** The click that ends a drag or a hold must not open the note (a key press, detail 0, is never one). */
  const onClickCapture = (e: { detail: number; stopPropagation(): void; preventDefault(): void }) => {
    if (!swallowClick.current || e.detail === 0) return;
    swallowClick.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  return { drag, touchRef, handlers: { onPointerDown, onContextMenu, onClickCapture } };
}

/** Index (in `shown`) of the card under the pointer, other than the dragged one. */
function hovered(box: HTMLElement | null, dragged: string, e: { clientX: number; clientY: number }, shown: string[]): number | null {
  if (!box) return null;
  for (const card of box.querySelectorAll<HTMLElement>(CARD)) {
    const id = card.dataset.noteId;
    if (!id || id === dragged) continue;
    const r = card.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      const at = shown.indexOf(id);
      return at < 0 ? null : at;
    }
  }
  return null;
}
