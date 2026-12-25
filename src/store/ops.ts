// Operation log (W10, W14; ADR 0011): every change to the notes is one operation.
// `apply` is pure and `invert` gives the undo of any operation, so the store,
// the IndexedDB log and undo/redo all share one vocabulary.
import type { Label, Note, Snapshot } from './model.ts';

export type NotePatch = Partial<Omit<Note, 'id' | 'createdAt'>>;

export type Op =
  | { type: 'create'; note: Note }
  | { type: 'update'; id: string; before: NotePatch; after: NotePatch }
  | { type: 'delete'; note: Note }
  /** The whole label list before and after (create, rename, delete: W06). */
  | { type: 'labels'; before: Label[]; after: Label[] }
  | { type: 'batch'; ops: Op[] };

export type LogEntry = { at: string; op: Op };

function patchNotes(notes: Note[], id: string, patch: NotePatch): Note[] {
  return notes.map((n) => (n.id === id ? { ...n, ...patch } : n));
}

export function apply(snapshot: Snapshot, op: Op): Snapshot {
  switch (op.type) {
    case 'create':
      return {
        ...snapshot,
        notes: [op.note, ...snapshot.notes.filter((n) => n.id !== op.note.id)],
      };
    case 'update':
      return {
        ...snapshot,
        notes: patchNotes(snapshot.notes, op.id, op.after),
      };
    case 'delete':
      return {
        ...snapshot,
        notes: snapshot.notes.filter((n) => n.id !== op.note.id),
      };
    case 'labels':
      return { ...snapshot, labels: op.after };
    case 'batch':
      return op.ops.reduce(apply, snapshot);
  }
}

export function invert(op: Op): Op {
  switch (op.type) {
    case 'create':
      return { type: 'delete', note: op.note };
    case 'delete':
      return { type: 'create', note: op.note };
    case 'update':
      return { type: 'update', id: op.id, before: op.after, after: op.before };
    case 'labels':
      return { type: 'labels', before: op.after, after: op.before };
    case 'batch':
      return { type: 'batch', ops: [...op.ops].reverse().map(invert) };
  }
}

/** Ids an operation writes, split into notes to put and notes to delete (applied in order), and whether it rewrites the labels. */
export function touched(op: Op): {
  put: Set<string>;
  del: Set<string>;
  labels: boolean;
} {
  const put = new Set<string>();
  const del = new Set<string>();
  let labels = false;
  const walk = (o: Op) => {
    if (o.type === 'batch') return o.ops.forEach(walk);
    if (o.type === 'labels') {
      labels = true;
      return;
    }
    const id = o.type === 'update' ? o.id : o.note.id;
    if (o.type === 'delete') {
      put.delete(id);
      del.add(id);
    } else {
      del.delete(id);
      put.add(id);
    }
  };
  walk(op);
  return { put, del, labels };
}

/** `op` without its changes to the notes in `ids`; null when nothing is left. */
export function without(op: Op, ids: ReadonlySet<string>): Op | null {
  if (op.type === 'labels') return op;
  if (op.type !== 'batch') return ids.has(op.type === 'update' ? op.id : op.note.id) ? null : op;
  const ops = op.ops.map((o) => without(o, ids)).filter((o): o is Op => o !== null);
  return ops.length ? { type: 'batch', ops } : null;
}

/** An update op for `patch`, recording only the fields that change; null when nothing does. */
export function updateOp(note: Note, patch: NotePatch): Op | null {
  const before: NotePatch = {};
  const after: NotePatch = {};
  for (const key of Object.keys(patch) as (keyof NotePatch)[]) {
    if (JSON.stringify(note[key]) === JSON.stringify(patch[key])) continue;
    (before as Record<string, unknown>)[key] = note[key];
    (after as Record<string, unknown>)[key] = patch[key];
  }
  return Object.keys(after).length ? { type: 'update', id: note.id, before, after } : null;
}

/** Notes in Trash longer than `days` days at `now`, as one delete batch (null when none). */
export function expiredTrash(notes: Note[], now: Date, days: number): Op | null {
  const cutoff = now.getTime() - days * 86_400_000;
  const ops: Op[] = notes
    .filter((n) => n.trashedAt !== null && Date.parse(n.trashedAt) <= cutoff)
    .map((note) => ({ type: 'delete', note }));
  return ops.length ? { type: 'batch', ops } : null;
}

/** A note is empty when it has no title, no picture and no text or list item text; empty drafts are discarded (W01). */
export function isEmptyNote(n: Pick<Note, 'title' | 'body' | 'images'>): boolean {
  if (n.title.trim() || n.images?.length) return false;
  return n.body.kind === 'text' ? !n.body.text.trim() : n.body.items.every((i) => !i.text.trim());
}
