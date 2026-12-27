// Changes that storage refused (a full quota, a closed connection). They stay
// on screen, and the backlog keeps them in order, so a later attempt runs them
// on what is stored by then (ADR 0056).
import type { Snapshot } from './model.ts';
import { onStored } from './onStored.ts';
import { apply, touched, type LogEntry, type Op } from './ops.ts';

export function createBacklog() {
  let entries: LogEntry[] = [];
  let labels = false;
  const ids = new Set<string>();
  return {
    isEmpty: () => entries.length === 0,
    entries: () => entries,
    add(entry: LogEntry) {
      const t = touched(entry.op);
      for (const id of [...t.put, ...t.del]) ids.add(id);
      labels ||= t.labels;
      entries = [...entries, entry];
    },
    /** Whether `op` builds on a refused change: the same note, or a note that may carry a label from here. */
    holds(op: Op): boolean {
      const { put, del, labels: list } = touched(op);
      return (labels && (list || put.size > 0)) || [...put, ...del].some((id) => ids.has(id));
    },
    /** `stored`, with the refused changes laid over it: re-reading must not drop them. */
    over(stored: Snapshot): Snapshot {
      return entries.reduce((now, { op }) => {
        const left = onStored(op, now);
        return left ? apply(now, left) : now;
      }, stored);
    },
    clear() {
      entries = [];
      labels = false;
      ids.clear();
    },
  };
}
