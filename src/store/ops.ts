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

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Fields that say when and where, not what: a note with a newer one still has this tab's change. */
const BOOKKEEPING: readonly string[] = ['updatedAt', 'order'];

/** The time and the repeat of a reminder are one setting: both go back, or neither. */
const REMINDER: readonly string[] = ['reminder', 'repeat'];

/** The names steps go by in marks.ts: a field of a note (a reminder is one), one label on a note, or the name of a label. */
const fieldOf = (id: string, key: string) => `${id}/${key === 'repeat' ? 'reminder' : key}`;
const labelOn = (id: string, label: string) => `${id}/label/${label}`;
const nameOf = (label: string) => `label/${label}`;

/** Whether nobody has written a field since the step that is about to go back (ADR 0066). */
export type Holds = (field: string) => boolean;

/** The fields `op` changes; not when and where, and not the making or deleting of a note. */
export function fieldsOf(op: Op): string[] {
  if (op.type === 'batch') return op.ops.flatMap(fieldsOf);
  if (op.type === 'labels') return op.before.filter((l) => op.after.some((n) => n.id === l.id && n.name !== l.name)).map((l) => nameOf(l.id));
  if (op.type !== 'update') return [];
  const { labelIds: had = [] } = op.before;
  const { labelIds: has = [] } = op.after;
  const labels = [...had.filter((l) => !has.includes(l)), ...has.filter((l) => !had.includes(l))].map((l) => labelOn(op.id, l));
  const keys = Object.keys(op.after).filter((key) => key !== 'labelIds' && !BOOKKEEPING.includes(key));
  return [...new Set(keys.map((key) => fieldOf(op.id, key))), ...labels];
}

/** What `op` found in `field`: a value, the reminder as a pair, whether the label was on the note, or the old name. */
export function readBefore(op: Op, field: string): unknown {
  if (op.type === 'batch') return op.ops.map((part) => readBefore(part, field)).find((value) => value !== undefined);
  if (op.type === 'labels') return op.before.find((l) => nameOf(l.id) === field)?.name;
  if (op.type !== 'update') return undefined;
  if (field.startsWith(labelOn(op.id, ''))) return op.before.labelIds?.includes(field.slice(labelOn(op.id, '').length));
  if (field === fieldOf(op.id, 'reminder')) return 'reminder' in op.before ? { reminder: op.before.reminder, repeat: op.before.repeat } : undefined;
  return op.before[Object.keys(op.before).find((key) => fieldOf(op.id, key) === field) as keyof NotePatch];
}

/** `op` as if it had found `value` in `field`, so its undo puts that there. */
export function withBefore(op: Op, field: string, value: unknown): Op {
  if (op.type === 'batch') return { ...op, ops: op.ops.map((part) => withBefore(part, field, value)) };
  if (op.type === 'labels') return { ...op, before: op.before.map((l) => (nameOf(l.id) === field ? { ...l, name: value as string } : l)) };
  if (op.type !== 'update' || !field.startsWith(`${op.id}/`)) return op;
  if (field.startsWith(labelOn(op.id, ''))) {
    const label = field.slice(labelOn(op.id, '').length);
    const others = (op.before.labelIds ?? []).filter((id) => id !== label);
    return { ...op, before: { ...op.before, labelIds: value ? [...others, label] : others } };
  }
  const key = Object.keys(op.before).find((k) => fieldOf(op.id, k) === field);
  if (!key) return op;
  return { ...op, before: { ...op.before, ...(REMINDER.includes(key) ? (value as NotePatch) : { [key]: value }) } };
}

/** What onlyMine() leaves of an operation: null when nothing, and how many changes of another tab it kept. */
export type Mine = { op: Op | null; kept: number };

/** The note's labels with only this step's own ones put back or taken off. */
export function myLabelIds(note: Note, before: string[], after: string[], labels: Label[]): { ids: string[]; kept: number } {
  const back = after.filter((id) => !before.includes(id) && !note.labelIds.includes(id));
  const exists = back.filter((id) => labels.some((l) => l.id === id));
  const kept = back.length - exists.length;
  if (kept === 0 && same(note.labelIds, before)) return { ids: after, kept };
  const off = before.filter((id) => !after.includes(id));
  return { ids: [...note.labelIds.filter((id) => !off.includes(id)), ...exists], kept };
}

/** Whether another label than `id` has this name, ignoring case. */
export const nameTaken = (labels: Label[], name: string, id: string) =>
  labels.some((l) => l.id !== id && l.name.toLocaleLowerCase() === name.toLocaleLowerCase());

function myUpdate(op: Extract<Op, { type: 'update' }>, snapshot: Snapshot, holds: Holds): Mine {
  const note = snapshot.notes.find((n) => n.id === op.id);
  if (!note) return { op: null, kept: 1 };
  const keys = Object.keys(op.after) as (keyof NotePatch)[];
  const theirs = (key: keyof NotePatch) => !holds(fieldOf(op.id, key)) || !same(note[key], op.before[key]);
  const reminderTheirs = keys.some((key) => REMINDER.includes(key) && theirs(key));
  // The step below was undone and left what this one wrote: nothing to put back.
  const idle = (key: keyof NotePatch) => (REMINDER.includes(key) ? REMINDER : [key]).every((k) => same(op.before[k as keyof NotePatch], op.after[k as keyof NotePatch]));
  const before: NotePatch = {};
  const after: NotePatch = {};
  let kept = 0;
  let reminderKept = false;
  for (const key of keys) {
    let value: unknown = op.after[key];
    if (idle(key)) continue;
    if (key === 'labelIds') {
      const [was, goal] = [op.before.labelIds ?? [], op.after.labelIds ?? []];
      const held = (label: string) => holds(labelOn(op.id, label));
      const mine = myLabelIds(note, was.filter(held), goal.filter(held), snapshot.labels);
      const taken = [...new Set([...was, ...goal])].filter((l) => !held(l) && note.labelIds.includes(l) !== goal.includes(l));
      kept += mine.kept + taken.length;
      value = mine.ids;
      if (same(note.labelIds, value)) continue;
    } else if (REMINDER.includes(key) ? reminderTheirs : theirs(key)) {
      if (same(note[key], value) || BOOKKEEPING.includes(key)) continue;
      if (!REMINDER.includes(key) || !reminderKept) kept += 1;
      reminderKept ||= REMINDER.includes(key);
      continue;
    }
    Object.assign(before, { [key]: note[key] });
    Object.assign(after, { [key]: value });
  }
  const left = Object.keys(after);
  // A time or place on its own is no change to undo, unless it was all the step did.
  const onlyBookkeeping = left.every((key) => BOOKKEEPING.includes(key)) && left.length < keys.length;
  return { op: left.length && !onlyBookkeeping ? { type: 'update', id: op.id, before, after } : null, kept };
}

function myLabels(op: Extract<Op, { type: 'labels' }>, { notes, labels: now }: Snapshot, holds: Holds): Mine {
  if (same(op.before, op.after)) return { op: null, kept: 0 };
  let next = now;
  let kept = 0;
  for (const old of op.before) {
    const target = op.after.find((l) => l.id === old.id);
    const current = now.find((l) => l.id === old.id);
    if (target?.name === old.name) continue;
    if (!target) {
      if (!current) continue;
      // Renamed, or put on a note, in the other tab: taking it away would undo that too.
      if (current.name !== old.name || notes.some((n) => n.labelIds.includes(old.id))) kept += 1;
      else next = next.filter((l) => l.id !== old.id);
    } else if (current?.name !== target.name) {
      if (current?.name !== old.name || !holds(nameOf(old.id)) || nameTaken(now, target.name, old.id)) kept += 1;
      else next = next.map((l) => (l.id === old.id ? { ...l, name: target.name } : l));
    }
  }
  op.after.forEach((label, at) => {
    if (op.before.some((l) => l.id === label.id) || now.some((l) => l.id === label.id)) return;
    if (nameTaken(now, label.name, label.id)) kept += 1;
    else next = [...next.slice(0, at), label, ...next.slice(at)];
  });
  if (kept === 0 && same(now, op.before)) return { op, kept };
  return { op: same(now, next) ? null : { type: 'labels', before: now, after: next }, kept };
}

/** Whether another tab has written to the note since `made`; its place in the grid does not count. */
function rewritten(now: Note, made: Note): boolean {
  const keys = new Set([...Object.keys(now), ...Object.keys(made)]) as Set<keyof Note>;
  return [...keys].some((key) => key !== 'order' && !same(now[key], made[key]));
}

/**
 * The part of `op` (an undo or a redo about to run) that is still this tab's to
 * change (ADR 0052). A value that is no longer what the step left there, or that
 * another step has written since (`holds`, ADR 0066), was changed in another tab:
 * it stays, and counts in `kept`. A batch must not change one note twice: no bulk
 * action does (tests/twoTabs.test.ts).
 */
export function onlyMine(op: Op, snapshot: Snapshot, holds: Holds = () => true): Mine {
  switch (op.type) {
    case 'update':
      return myUpdate(op, snapshot, holds);
    case 'labels':
      return myLabels(op, snapshot, holds);
    case 'create':
      return { op: snapshot.notes.some((n) => n.id === op.note.id) ? null : op, kept: 0 };
    case 'delete': {
      const now = snapshot.notes.find((n) => n.id === op.note.id);
      if (!now) return { op: null, kept: 0 };
      return rewritten(now, op.note) ? { op: null, kept: 1 } : { op, kept: 0 };
    }
    case 'batch': {
      const ops: Op[] = [];
      let kept = 0;
      let now = snapshot;
      for (const part of op.ops) {
        const mine = onlyMine(part, now, holds);
        kept += mine.kept;
        if (!mine.op) continue;
        ops.push(mine.op);
        now = apply(now, mine.op);
      }
      return { op: ops.length ? { type: 'batch', ops } : null, kept };
    }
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

/** The notes `op` is about, and those of them it makes. */
export function about(op: Op): { all: string[]; made: string[] } {
  if (op.type === 'labels') return { all: [], made: [] };
  if (op.type === 'update') return { all: [op.id], made: [] };
  if (op.type !== 'batch') return { all: [op.note.id], made: op.type === 'create' ? [op.note.id] : [] };
  const parts = op.ops.map(about);
  return { all: parts.flatMap((p) => p.all), made: parts.flatMap((p) => p.made) };
}

/** An update op for `patch`, recording only the fields that change (a reminder is one field); null when nothing does. */
export function updateOp(note: Note, patch: NotePatch): Op | null {
  const before: NotePatch = {};
  const after: NotePatch = {};
  for (const key of Object.keys(patch) as (keyof NotePatch)[]) {
    if (same(note[key], patch[key])) continue;
    (before as Record<string, unknown>)[key] = note[key];
    (after as Record<string, unknown>)[key] = patch[key];
  }
  // Stored as a pair, so two tabs cannot leave the time of one with the repeat of the other.
  if ('reminder' in after !== 'repeat' in after) {
    const { reminder, repeat } = { ...note, ...patch };
    Object.assign(before, { reminder: note.reminder, repeat: note.repeat });
    Object.assign(after, { reminder, repeat });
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
