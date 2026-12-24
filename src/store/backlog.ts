// Changes that storage refused (a full quota, a closed connection). They stay
// in the snapshot on screen; the backlog remembers which records they touched,
// so a later attempt stores each one as it is by then, not as it was.
import type { Label, Note, Snapshot } from './model.ts';
import { touched, type LogEntry } from './ops.ts';

export type Pending = { entries: LogEntry[]; put: Note[]; del: string[]; labels: Label[] | undefined };

export function createBacklog(logLimit: number) {
  let entries: LogEntry[] = [];
  let labels = false;
  const ids = new Set<string>();
  return {
    isEmpty: () => entries.length === 0,
    add(entry: LogEntry) {
      const t = touched(entry.op);
      for (const id of [...t.put, ...t.del]) ids.add(id);
      labels ||= t.labels;
      entries = [...entries, entry].slice(-logLimit);
    },
    /** What to store so storage matches `now` for every record a refused change touched. */
    pending(now: Snapshot): Pending {
      const put = now.notes.filter((n) => ids.has(n.id));
      const kept = new Set(put.map((n) => n.id));
      return { entries, put, del: [...ids].filter((id) => !kept.has(id)), labels: labels ? now.labels : undefined };
    },
    /** `stored`, with the refused changes from `shown` laid over it: re-reading must not drop them. */
    over(stored: Snapshot, shown: Snapshot): Snapshot {
      if (entries.length === 0) return stored;
      return {
        notes: [...shown.notes.filter((n) => ids.has(n.id)), ...stored.notes.filter((n) => !ids.has(n.id))],
        labels: labels ? shown.labels : stored.labels,
      };
    },
    clear() {
      entries = [];
      labels = false;
      ids.clear();
    },
  };
}
