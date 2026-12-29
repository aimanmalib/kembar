// M09: drag a card to a new place with a mouse or pen. Past a small threshold
// the card follows the pointer, and the grid shows the other cards in the order
// the drop would give. The target is the slot under the pointer, and the slots
// are the cards' resting boxes, read when the drag begins: the cards on screen
// glide while they make room, so reading them would flip the target back.
// The list can change during a drag: a note being written is saved, an undo, or
// another tab. So a drag holds the note's id, never its position, and reads the
// slots again after each change. If its note leaves the list, the drag ends.
// Dropping commits one move (one undo step); Escape cancels. The keyboard has
// Shift+J / Shift+K (shortcuts.json).
// Touch (ADR 0026): a finger that moves at once scrolls the page. A finger held
// still selects the card (W11); moving it after that drags the card instead.
// Near the top or bottom edge the page scrolls (ADR 0027, edgeScroll.ts).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import layout from '../data/layout.json';
import { labelHeight } from '../label/labelHeight.ts';
import { startEdgeScroll } from './edgeScroll.ts';
import { slotAt, type Slot } from './masonry.ts';

/** The dragged note, the index a drop would give it, and where its card is, relative to the grid element. */
export type Drag = { id: string; to: number; x: number; y: number };

type Start = {
  id: string;
  x: number;
  y: number;
  now: { x: number; y: number };
  /** Where on the card it was pressed, from the card's top left corner. */
  grab: { x: number; y: number };
  pointer: number;
  touch: boolean;
  held: boolean;
  /** Set when the drag begins and again when the list changes: the list, its slots and the target in it. */
  ids: string[];
  slots: Slot[];
  to: number;
};

type Options = {
  /** Resting boxes of the cards, in the order of `ids`, relative to `box` (the grid element). */
  slots: (box: HTMLElement) => Slot[];
  /** Commits a move; without it cards cannot be dragged (search, Trash). */
  onMove?: (id: string, to: number) => void;
  /** A touch hold on a card; called again for the same card when the hold turns into a drag. */
  onHold: (id: string) => void;
};

const CARD = '[data-testid="note-card"]';
const HEADER = 'header';
const CONTROL = 'button, input, a:not([data-note-link]), [role="checkbox"], [role="dialog"]';

/** `items` with the item at `from` moved to `to`. */
export function arrayMove<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= items.length) return items;
  const next = [...items];
  const [moving] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, moving as T);
  return next;
}

/**
 * The target `to` after the list changed from `before` to `after`: the note goes
 * back in front of the same neighbour, or of the next one that is still there.
 * A note that had not moved yet stays where the new list has it.
 */
export function retarget(before: string[], after: string[], id: string, to: number): number {
  if (before.indexOf(id) === to) return after.indexOf(id);
  const rest = after.filter((other) => other !== id);
  const next = before
    .filter((other) => other !== id)
    .slice(to)
    .find((other) => rest.includes(other));
  return next === undefined ? rest.length : rest.indexOf(next);
}

export function useCardDrag(ids: string[], { slots, onMove, onHold }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = useRef<Start | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const box = useRef<HTMLElement | null>(null);
  const swallowClick = useRef(false);
  /** The card under the press, and where the press was. */
  const pressed = useRef<{ card: HTMLElement; x: number; y: number } | null>(null);
  const holdTimer = useRef(0);
  const stopScroll = useRef<(() => void) | null>(null);
  const latest = useRef({ ids, slots, onMove, onHold });
  latest.current = { ids, slots, onMove, onHold };

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const end = useCallback((commit: boolean) => {
    const d = dragRef.current;
    window.clearTimeout(holdTimer.current);
    stopScroll.current?.();
    stopScroll.current = null;
    start.current = null;
    if (d) {
      swallowClick.current = true;
      if (commit && d.to !== latest.current.ids.indexOf(d.id)) latest.current.onMove?.(d.id, d.to);
    }
    update(null);
  }, []);

  /** Puts the card under the pointer and finds its slot: after every move, every scroll and every change of the list. */
  const follow = useCallback(() => {
    const s = start.current;
    const grid = box.current;
    if (!s || !grid) return;
    const d = dragRef.current;
    const at = grid.getBoundingClientRect();
    s.to = slotAt(s.slots, s.now.x - at.left, s.now.y - at.top) ?? s.to;
    const x = s.now.x - s.grab.x - at.left;
    const y = s.now.y - s.grab.y - at.top;
    // Our own scrolling is followed at once; its scroll event then has nothing to add.
    if (d?.to === s.to && d.x === x && d.y === y) return;
    update({ id: s.id, to: s.to, x, y });
  }, []);

  // Before the browser paints the changed list, so the card never leaves the pointer.
  const list = ids.join(' ');
  useLayoutEffect(() => {
    const s = start.current;
    if (!s) return;
    const now = latest.current.ids;
    if (!now.includes(s.id)) {
      end(false);
      return;
    }
    if (!dragRef.current || !box.current) return;
    s.to = retarget(s.ids, now, s.id, s.to);
    s.ids = now;
    s.slots = latest.current.slots(box.current);
    follow();
  }, [list, end, follow]);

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
      const grid = box.current;
      if (!grid) return;
      s.now = { x: e.clientX, y: e.clientY };
      if (!d) {
        s.ids = latest.current.ids;
        s.to = s.ids.indexOf(s.id);
        s.slots = latest.current.slots(grid);
        window.getSelection()?.removeAllRanges(); // text the press began to select
        if (s.held) latest.current.onHold(s.id); // a drag, so take the hold's selection back
        const header = document.querySelector(HEADER);
        stopScroll.current = startEdgeScroll({
          settings: layout.drag.edge,
          top: () => header?.getBoundingClientRect().bottom ?? 0,
          foot: labelHeight,
          pointer: () => ({ y: s.now.y, from: s.y }),
          onScroll: follow,
        });
      }
      follow();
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
      stopScroll.current?.();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key, true);
    };
  }, [end, follow]);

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
    pressed.current = null;
    if (start.current) end(false); // a second finger: a pinch, not a hold
    const touch = e.pointerType === 'touch';
    if (e.button !== 0 || !e.isPrimary) return;
    const target = e.target as Element;
    if (target.closest(CONTROL)) return;
    const card = target.closest<HTMLElement>(CARD);
    const id = card?.dataset.noteId;
    if (!card || !id || !latest.current.ids.includes(id)) return;
    pressed.current = { card, x: e.clientX, y: e.clientY };
    if (!touch && !onMove) return;
    box.current = e.currentTarget;
    const now = { x: e.clientX, y: e.clientY };
    const corner = card.getBoundingClientRect();
    const grab = { x: now.x - corner.left, y: now.y - corner.top };
    const press: Start = { id, ...now, now, grab, pointer: e.pointerId, touch, held: false, ids: [], slots: [], to: -1 };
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

  /**
   * The click that ends a drag or a hold must not open the note (a key press, detail 0, is never one).
   * While cards glide, a press can begin on one card and end on another that passes over it. The browser
   * then sends the click to the grid, and no card would hear it: it belongs to the card that was pressed.
   */
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (e.detail === 0) return;
    const press = pressed.current;
    pressed.current = null;
    if (swallowClick.current) {
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (!press?.card.isConnected || (e.target as Element).closest(CARD)) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < layout.drag.thresholdPx) press.card.click();
  };

  return { drag, touchRef, handlers: { onPointerDown, onContextMenu, onClickCapture } };
}
