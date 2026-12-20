// V05 masonry grid and V06 list view. Cards are measured after render and
// placed by `place()`; the grid reports data-laid-out once every card has a
// measured height, which the e2e tests wait for.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import layout from '../data/layout.json';
import type { Label, Note } from '../store/model.ts';
import { gridFor, place, usedWidth } from './masonry.ts';
import { NoteCard } from './NoteCard.tsx';
import { durationMs } from '../ui/motion.ts';
import { ARROWS, neighbour, type Arrow } from './roving.ts';
import styles from './NoteGrid.module.css';

type Props = {
  notes: Note[];
  labels: Label[];
  mode: 'grid' | 'list';
  compact: boolean;
  testId: string;
  onOpen: (id: string) => void;
  onDeleteForever: (note: Note) => void;
};

export function NoteGrid({ notes, labels, mode, compact, testId, onOpen, onDeleteForever }: Props) {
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
  const key = notes.map((n) => n.id).join(' ');
  const lastKey = useRef(key);
  const glideUntil = useRef(0);
  if (lastKey.current !== key) {
    lastKey.current = key;
    glideUntil.current = performance.now() + GLIDE_WINDOW_MS;
  }
  const glide = settled && performance.now() < glideUntil.current;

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
  }, [notes, mode]);

  const grid = gridFor(width, layout, compact);
  const measured = mode === 'list' || (width > 0 && notes.every((n) => heights[n.id] !== undefined));
  const { at, height } = place(
    notes.map((n) => heights[n.id] ?? 0),
    grid,
  );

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
    onFocus: () => setCurrent(n.id),
    ref: (el: HTMLElement | null) => {
      if (el) cards.current.set(n.id, el);
      else cards.current.delete(n.id);
    },
  });

  if (mode === 'list') {
    return (
      <div className={styles.list} data-testid={testId} data-mode="list" data-laid-out="true" onKeyDown={onKeyDown}>
        {notes.map((n) => (
          <NoteCard key={n.id} {...card(n)} />
        ))}
      </div>
    );
  }

  const offset = Math.max(0, (width - usedWidth(grid, notes.length)) / 2);
  return (
    <div
      ref={box}
      className={styles.grid}
      data-testid={testId}
      data-mode="grid"
      data-columns={grid.columns}
      data-laid-out={measured}
      data-settled={settled}
      data-glide={glide || undefined}
      onKeyDown={onKeyDown}
    >
      <div className={styles.stage} style={{ height, visibility: measured ? 'visible' : 'hidden' }}>
        {notes.map((n, i) => (
          <NoteCard
            key={n.id}
            {...card(n)}
            style={{
              position: 'absolute',
              width: grid.cardWidth,
              transform: `translate(${offset + (at[i]?.x ?? 0)}px, ${at[i]?.y ?? 0}px)`,
            }}
          />
        ))}
      </div>
    </div>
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
