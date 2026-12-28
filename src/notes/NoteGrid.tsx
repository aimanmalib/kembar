// V05 masonry grid and V06 list view. Cards are measured after render and
// placed by `place()`; the grid reports data-laid-out once every card has a
// measured height, which the e2e tests wait for. A change reads the height of
// the cards it changed, not of all of them, and redraws only those (ADR 0062).
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import layout from '../data/layout.json';
import type { Label, Note } from '../store/model.ts';
import { selection } from '../store/selection.ts';
import { blockLeft, gridFor, place, type Slot } from './masonry.ts';
import { NoteCard as Card } from './NoteCard.tsx';
import { durationMs } from '../ui/motion.ts';
import { ARROWS, neighbour, type Arrow } from './roving.ts';
import { arrayMove, useCardDrag } from './useCardDrag.ts';
import styles from './NoteGrid.module.css';

type Props = {
  notes: Note[];
  labels: Label[];
  mode: 'grid' | 'list';
  compact: boolean;
  testId: string;
  /** Section title above the cards; it starts where the first column starts. */
  heading?: { id: string; text: string } | undefined;
  /** Cards in the fullest section of the page: sections share one left edge. */
  span: number;
  onOpen: (id: string) => void;
  onDeleteForever: (note: Note) => void;
  /** M09: moves the note `id` to the index `to`; without it cards cannot be dragged. */
  onMove?: (id: string, to: number) => void;
};

export function NoteGrid({ notes: given, labels, mode, compact, testId, heading, span, onOpen, onDeleteForever, onMove }: Props) {
  const ids = given.map((n) => n.id);
  const slots = useRef<(el: HTMLElement) => Slot[]>(() => []);
  const { drag, touchRef, handlers } = useCardDrag(ids, {
    slots: (el) => slots.current(el),
    onMove,
    onHold: (id) => selection().toggle(id),
  });
  // While dragging, the other cards show the order the drop would give.
  const notes = drag ? arrayMove(given, ids.indexOf(drag.id), drag.to) : given;
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  // Cards drawn since their heights were last read.
  const drawn = useRef(new Set<string>());
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  // M08: the one card in the Tab order (first card until another is focused).
  const [current, setCurrent] = useState<string | null>(null);
  const active = notes.some((n) => n.id === current) ? current : (notes[0]?.id ?? null);
  // M05: cards glide to new places only after the first layout; ids seen so
  // far tell a newly added card (fades in) from one that moved.
  const [settled, setSettled] = useState(false);
  const seen = useRef(new Set<string>());
  // Cards glide only for a short while after the notes themselves change
  // (added, removed, pinned). A resize or a late font load moves cards too:
  // those jump, so nothing is mid-flight when the page is measured or read.
  // A drop changes the key too, so the dropped card glides into its place.
  // So does `span`: a note added to the other section can shift this one.
  const key = notes.map((n) => n.id).join(' ') + ` ${span}` + (drag ? ' drag' : '');
  const lastKey = useRef(key);
  const glideUntil = useRef(0);
  if (lastKey.current !== key) {
    lastKey.current = key;
    glideUntil.current = performance.now() + GLIDE_WINDOW_MS;
  }
  const glide = settled && performance.now() < glideUntil.current;

  const grid = gridFor(width, layout, compact);
  const { cardWidth } = grid;

  // Reads the cards that were drawn again; all of them with `all`.
  const measure = useRef((_all: boolean) => {});
  measure.current = (all) => {
    const el = box.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const next: Record<string, number> = {};
    for (const id of all ? cards.current.keys() : drawn.current) {
      const card = cards.current.get(id);
      if (card) next[id] = card.offsetHeight;
    }
    drawn.current.clear();
    setHeights((prev) => merged(prev, next));
  };
  // Heights read at the old card width would place the cards wrongly for a frame, which a first visit would show.
  useLayoutEffect(() => measure.current(true), [mode, cardWidth]);
  // Before the browser paints the changed notes, so no card shows at the wrong place for a frame.
  useLayoutEffect(() => measure.current(false));

  // One observer for the life of the grid, for what changes without a new note: a late font, a resized window.
  const [observer] = useState(
    () =>
      new ResizeObserver((entries) => {
        const el = box.current;
        if (!el) return;
        const next: Record<string, number> = {};
        for (const { target } of entries) {
          const id = (target as HTMLElement).dataset.noteId;
          if (target === el) setWidth(el.clientWidth);
          else if (id && target.isConnected) next[id] = (target as HTMLElement).offsetHeight;
        }
        setHeights((prev) => merged(prev, next));
      }),
  );

  // M09 list view: the dragged card stays under the pointer while the list reorders around it.
  useLayoutEffect(() => {
    if (mode !== 'list' || !drag) return;
    const el = cards.current.get(drag.id);
    const list = el?.parentElement;
    if (!el || !list) return;
    el.style.transform = `translate(${drag.x + list.offsetLeft - el.offsetLeft}px, ${drag.y + list.offsetTop - el.offsetTop}px)`;
    return () => {
      el.style.transform = '';
    };
  });

  const gridRef = useCallback(
    (el: HTMLDivElement | null) => {
      box.current = el;
      if (el) observer.observe(el);
      const stop = touchRef(el);
      return () => {
        if (el) observer.unobserve(el);
        box.current = null;
        stop?.();
      };
    },
    [touchRef, observer],
  );

  const measured = mode === 'list' || (width > 0 && notes.every((n) => heights[n.id] !== undefined));
  const { at, height } = place(
    notes.map((n) => heights[n.id] ?? 0),
    grid,
  );
  const offset = blockLeft(width, grid, span, compact);
  // M09: read as a drag begins and when the notes change during one. The places
  // come from place() in the order before the drag, not from the cards on screen,
  // which show the new order and may still be gliding.
  slots.current = (el) => {
    const tall = given.map((n) => cards.current.get(n.id)?.offsetHeight ?? 0);
    const list = mode === 'list';
    const g = list ? { columns: 1, cardWidth: el.clientWidth, gutter: parseFloat(getComputedStyle(el).rowGap) || 0 } : grid;
    return place(tall, g).at.map((p, i) => ({ left: (list ? 0 : offset) + p.x, top: p.y, width: g.cardWidth, height: tall[i] ?? 0 }));
  };

  useEffect(() => {
    if (!measured) return;
    notes.forEach((n) => {
      if (settled && !seen.current.has(n.id)) fadeIn(cards.current.get(n.id));
      seen.current.add(n.id);
    });
    if (settled) return;
    const raf = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(raf);
  }, [measured, notes, settled]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!ARROWS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    const from = notes.findIndex((n) => n.id === (e.target as HTMLElement).dataset.noteId);
    if (from < 0) return; // only from a card itself, never from its controls
    e.preventDefault();
    const to = neighbour(from, e.key as Arrow, notes.length, mode === 'grid' ? at : undefined);
    const id = notes[to]?.id;
    if (id) cards.current.get(id)?.focus();
  };
  // The same functions on every render, so a card whose note did not change is not drawn again.
  const latest = useRef({ onOpen, onDeleteForever });
  latest.current = { onOpen, onDeleteForever };
  const [calls] = useState(() => ({
    onOpen: (id: string) => latest.current.onOpen(id),
    onDeleteForever: (note: Note) => latest.current.onDeleteForever(note),
    onFocus: setCurrent,
    onDrawn: (id: string) => void drawn.current.add(id),
    onElement: (id: string, el: HTMLElement) => {
      cards.current.set(id, el);
      observer.observe(el);
      return () => {
        observer.unobserve(el);
        cards.current.delete(id);
      };
    },
  }));
  const card = (n: Note) => ({
    note: n,
    labels,
    ...calls,
    tabbable: n.id === active,
    dragging: drag?.id === n.id,
  });

  const title = heading && (
    <h2
      id={heading.id}
      className={mode === 'list' ? `${styles.title} ${styles.listTitle}` : styles.title}
      style={mode === 'list' ? undefined : { transform: `translateX(${offset}px)` }}
      data-glide={glide || undefined}
    >
      {heading.text}
    </h2>
  );

  if (mode === 'list') {
    return (
      <>
        {title}
        <div
          ref={touchRef}
          className={styles.list}
          data-part="NoteGrid"
          data-testid={testId}
          data-mode="list"
          data-laid-out="true"
          data-dragging={drag ? true : undefined}
          onKeyDown={onKeyDown}
          {...handlers}
        >
          {notes.map((n) => (
            <NoteCard key={n.id} {...card(n)} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      {title}
      <div
        ref={gridRef}
        className={styles.grid}
        data-part="NoteGrid"
        data-testid={testId}
        data-mode="grid"
        data-columns={grid.columns}
        data-laid-out={measured}
        data-settled={settled}
        data-glide={glide || undefined}
        data-dragging={drag ? true : undefined}
        onKeyDown={onKeyDown}
        {...handlers}
      >
        {/* Hidden before the first layout only. A later card is measured before the browser paints,
            and hiding the stage for it would style every element of every card again. */}
        <div className={styles.stage} style={{ height, visibility: measured || settled ? 'visible' : 'hidden' }}>
          {notes.map((n, i) => {
            const followed = drag?.id === n.id;
            const x = followed ? drag.x : offset + (at[i]?.x ?? 0);
            const y = followed ? drag.y : (at[i]?.y ?? 0);
            return (
              <NoteCard
                key={n.id}
                {...card(n)}
                width={grid.cardWidth}
                x={x}
                y={y}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}

/** A card is drawn again only when something it shows has changed. */
const NoteCard = memo(Card);

/** How long after a change of notes their cards may still be re-placed (heights measured). */
const GLIDE_WINDOW_MS = layout.glideWindowMs;

/** M05: a newly added card fades in where it lands (kept under reduced motion). */
function fadeIn(el: HTMLElement | undefined) {
  if (typeof el?.animate !== 'function') return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: durationMs('--k-dur-fade'), easing: 'linear' });
}

/** `prev` with the heights in `next`; the same object when none of them is new. */
function merged(prev: Record<string, number>, next: Record<string, number>): Record<string, number> {
  return Object.keys(next).some((id) => prev[id] !== next[id]) ? { ...prev, ...next } : prev;
}
