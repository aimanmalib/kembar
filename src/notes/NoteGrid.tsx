// V05 masonry grid and V06 list view. Cards are measured after render and
// placed by `place()`; the grid reports data-laid-out once every card has a
// measured height, which the e2e tests wait for.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import layout from '../data/layout.json';
import type { Label, Note } from '../store/model.ts';
import { selection } from '../store/selection.ts';
import { blockLeft, gridFor, place, type Slot } from './masonry.ts';
import { NoteCard } from './NoteCard.tsx';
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
  /** M09: moves the card at `from` to `to`; without it cards cannot be dragged. */
  onMove?: (from: number, to: number) => void;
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
  const notes = drag ? arrayMove(given, drag.from, drag.to) : given;
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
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

  // Runs again when the card width changes: heights read at the old width would
  // place the cards wrongly for a frame, which a first visit would show.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      setWidth(el.clientWidth);
      const next: Record<string, number> = {};
      cards.current.forEach((c, id) => {
        next[id] = c.offsetHeight;
      });
      setHeights((prev) => (same(prev, next) ? prev : next));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    cards.current.forEach((c) => ro.observe(c));
    measure();
    return () => ro.disconnect();
  }, [notes, mode, cardWidth]);

  // M09 list view: the dragged card stays under the pointer while the list reorders around it.
  const listStart = useRef<{ id: string; top: number } | null>(null);
  useLayoutEffect(() => {
    if (mode !== 'list' || !drag) {
      listStart.current = null;
      return;
    }
    const el = cards.current.get(drag.id);
    if (!el) return;
    if (listStart.current?.id !== drag.id) listStart.current = { id: drag.id, top: el.offsetTop };
    el.style.transform = `translate(${drag.dx}px, ${drag.dy + listStart.current.top - el.offsetTop}px)`;
    return () => {
      el.style.transform = '';
    };
  });

  const gridRef = useCallback(
    (el: HTMLDivElement | null) => {
      box.current = el;
      const stop = touchRef(el);
      return () => {
        box.current = null;
        stop?.();
      };
    },
    [touchRef],
  );

  const measured = mode === 'list' || (width > 0 && notes.every((n) => heights[n.id] !== undefined));
  const { at, height } = place(
    notes.map((n) => heights[n.id] ?? 0),
    grid,
  );
  // The dragged card starts from its place in the order before the drag.
  const origin = drag
    ? place(
        given.map((n) => heights[n.id] ?? 0),
        grid,
      ).at[drag.from]
    : undefined;
  const offset = blockLeft(width, grid, span, compact);
  // M09: read once as a drag begins. In the grid these come from place(), not
  // from the cards, which may still be gliding from the last drop.
  slots.current = (el) =>
    given.map((n, i) => {
      const c = cards.current.get(n.id);
      if (mode === 'list')
        return {
          left: (c?.offsetLeft ?? 0) - el.offsetLeft,
          top: (c?.offsetTop ?? 0) - el.offsetTop,
          width: c?.offsetWidth ?? 0,
          height: c?.offsetHeight ?? 0,
        };
      return { left: offset + (at[i]?.x ?? 0), top: at[i]?.y ?? 0, width: grid.cardWidth, height: heights[n.id] ?? 0 };
    });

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
  const card = (n: Note) => ({
    note: n,
    labels,
    onOpen,
    onDeleteForever,
    tabbable: n.id === active,
    dragging: drag?.id === n.id,
    onFocus: () => setCurrent(n.id),
    ref: (el: HTMLElement | null) => {
      if (el) cards.current.set(n.id, el);
      else cards.current.delete(n.id);
    },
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
        <div className={styles.stage} style={{ height, visibility: measured ? 'visible' : 'hidden' }}>
          {notes.map((n, i) => {
            const followed = drag?.id === n.id && origin;
            const x = followed ? origin.x + drag.dx : (at[i]?.x ?? 0);
            const y = followed ? origin.y + drag.dy : (at[i]?.y ?? 0);
            return (
              <NoteCard
                key={n.id}
                {...card(n)}
                style={{ position: 'absolute', width: grid.cardWidth, transform: `translate(${offset + x}px, ${y}px)` }}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}

/** How long after a change of notes their cards may still be re-placed (heights measured). */
const GLIDE_WINDOW_MS = layout.glideWindowMs;

/** M05: a newly added card fades in where it lands (kept under reduced motion). */
function fadeIn(el: HTMLElement | undefined) {
  if (typeof el?.animate !== 'function') return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: durationMs('--k-dur-fade'), easing: 'linear' });
}

function same(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}
