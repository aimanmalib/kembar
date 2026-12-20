// V05 masonry grid and V06 list view. Cards are measured after render and
// placed by `place()`; the grid reports data-laid-out once every card has a
// measured height, which the e2e tests wait for.
import { useLayoutEffect, useRef, useState } from 'react';
import layout from '../data/layout.json';
import type { Label, Note } from '../store/model.ts';
import { gridFor, place, usedWidth } from './masonry.ts';
import { NoteCard } from './NoteCard.tsx';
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

  if (mode === 'list') {
    return (
      <div className={styles.list} data-testid={testId} data-mode="list" data-laid-out="true">
        {notes.map((n) => (
          <NoteCard key={n.id} note={n} labels={labels} onOpen={onOpen} onDeleteForever={onDeleteForever} />
        ))}
      </div>
    );
  }

  const grid = gridFor(width, layout, compact);
  const measured = width > 0 && notes.every((n) => heights[n.id] !== undefined);
  const { at, height } = place(
    notes.map((n) => heights[n.id] ?? 0),
    grid,
  );
  const offset = Math.max(0, (width - usedWidth(grid, notes.length)) / 2);
  return (
    <div ref={box} className={styles.grid} data-testid={testId} data-mode="grid" data-columns={grid.columns} data-laid-out={measured}>
      <div className={styles.stage} style={{ height, visibility: measured ? 'visible' : 'hidden' }}>
        {notes.map((n, i) => (
          <NoteCard
            key={n.id}
            note={n}
            labels={labels}
            onOpen={onOpen}
            onDeleteForever={onDeleteForever}
            ref={(el) => {
              if (el) cards.current.set(n.id, el);
              else cards.current.delete(n.id);
            }}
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

function same(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}
