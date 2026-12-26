// Note order (M09). Each note carries `order`; a higher value shows first, so
// a new note (max + 1) lands on top as it does with newest-first. Records from
// before IndexedDB v3 have no order and take their creation time, which keeps
// the newest-first order they were shown in until the first move.
import type { Note } from './model.ts';
import { updateOp, type Op } from './ops.ts';

type Ordered = Pick<Note, 'createdAt'> & { order?: number };

/** The order a stored record had before v3 (its creation time in ms). */
export function legacyOrder(n: Ordered): number {
  const t = Date.parse(n.createdAt);
  return Number.isFinite(t) ? t : 0;
}

/** The record with an order, filling a missing one from its creation time. */
export function withOrder<T extends Ordered>(n: T): T & { order: number } {
  return typeof n.order === 'number' && Number.isFinite(n.order) ? (n as T & { order: number }) : { ...n, order: legacyOrder(n) };
}

/** Display order: highest `order` first; equal values fall back to newest first. */
export function byPosition(a: Note, b: Note): number {
  return b.order - a.order || b.createdAt.localeCompare(a.createdAt);
}

/** The order for a note placed above every other one. */
export function topOrder(notes: Pick<Note, 'order'>[], at: string): number {
  const max = notes.reduce((m, n) => Math.max(m, n.order), -Infinity);
  return Math.max(Date.parse(at) || 0, max + 1);
}

/**
 * Moves the note `id` to index `to` of `section`, as one undoable operation. The section
 * keeps its own order values, handed out again by position, so notes outside
 * it (other views, the other section) do not move. Null when nothing changes.
 */
export function moveOp(section: Note[], id: string, to: number): Op | null {
  const from = section.findIndex((n) => n.id === id);
  if (from === to || from < 0 || to < 0 || from >= section.length || to >= section.length) return null;
  const values = section.map((n) => n.order);
  // Equal values (two records from the same millisecond) would make the move a
  // no-op: step each one just below the one before it.
  for (let i = 1; i < values.length; i++) if (values[i]! >= values[i - 1]!) values[i] = values[i - 1]! - 1;
  const next = [...section];
  const [moving] = next.splice(from, 1);
  next.splice(to, 0, moving!);
  const ops = next.map((n, i) => updateOp(n, { order: values[i]! })).filter((o): o is Op => o !== null);
  if (ops.length === 0) return null;
  return ops.length === 1 ? ops[0]! : { type: 'batch', ops };
}
