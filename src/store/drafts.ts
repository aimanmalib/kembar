// What is typed is stored while it is being typed, so a reload or a closed tab
// does not lose it. A session writes only the fields this tab changed since its
// own last write: an open editor never answers a change from another tab, so
// two tabs cannot overwrite each other in turns. finish() turns all writes of
// the session into one Undo step.
import type { Draft, NotesState } from './notesStore.ts';
import type { Note } from './model.ts';
import { isEmptyNote, updateOp, type NotePatch } from './ops.ts';

type State = () => NotesState;
export type Content = Pick<Note, 'title' | 'body' | 'images'>;

const CONTENT = ['title', 'body', 'images'] as const;
const find = (state: State, id: string | null) => state().snapshot?.notes.find((n) => n.id === id);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The fields of `next` that differ from `last`. */
function changed<T extends object>(last: T, next: T): Partial<T> {
  const keys = Object.keys(next) as (keyof T)[];
  return Object.fromEntries(keys.filter((k) => !same(last[k], next[k])).map((k) => [k, next[k]])) as Partial<T>;
}

/** Editing an existing note in the editor dialog. */
export function editSession(state: State, note: Note, now: () => Date = () => new Date()) {
  const id = note.id;
  let last: Content = { title: note.title, body: note.body, images: note.images };
  /** The edited fields, and the "Edited" time, as they were before this session. */
  let before: NotePatch | null = null;
  /** The same fields as this tab last wrote them: another tab may have written since. */
  let mine: NotePatch = {};

  const save = (next: Content): Promise<void> => {
    const patch: NotePatch = changed(last, next);
    last = next;
    const current = find(state, id);
    if (!current || !updateOp(current, patch)) return Promise.resolve();
    const start: NotePatch = (before ??= { updatedAt: current.updatedAt });
    for (const key of CONTENT) if (key in patch && !(key in start)) Object.assign(start, { [key]: current[key] });
    // Typing and then taking it all back is not an edit: the old time returns.
    const undone = CONTENT.every((key) => !(key in start) || same({ ...current, ...patch }[key], start[key]));
    const updatedAt = undone ? start.updatedAt! : now().toISOString();
    mine = { ...mine, ...patch, updatedAt };
    return state().dispatch(updateOp(current, { ...patch, updatedAt }), false);
  };

  return {
    save,
    finish(next: Content): Promise<void> {
      const done = save(next);
      const current = find(state, id);
      if (before && current) {
        state().record(updateOp({ ...current, ...before }, mine));
      }
      before = null;
      mine = {};
      return done;
    },
  };
}

/** Writing a new note in the composer. The grid leaves the note out (`composing`) until finish(). */
export function composeSession(state: State, now: () => Date = () => new Date()) {
  let id: string | null = null;
  let last: Draft | null = null;
  /** The note as this tab last wrote it, without what another tab changed since. */
  let mine: Note | null = null;

  const save = (next: Draft): Promise<void> => {
    const patch = last ? changed(last, next) : next;
    if (Object.keys(patch).length === 0) return Promise.resolve();
    last = next;
    const current = find(state, id);
    if (isEmptyNote(next)) {
      id = null;
      return state().dispatch(current ? { type: 'delete', note: current } : null, false);
    }
    const whole = state().build(next);
    if (!current) {
      id = whole.id;
      mine = whole;
      state().setComposing(id);
      return state().dispatch({ type: 'create', note: whole }, false);
    }
    const fields: NotePatch = Object.fromEntries(Object.keys(patch).map((k) => [k, whole[k as keyof Note]]));
    if ('reminder' in patch) fields.repeat = whole.repeat;
    if (CONTENT.some((key) => key in patch)) fields.updatedAt = now().toISOString();
    if (mine) mine = { ...mine, ...fields };
    return state().dispatch(updateOp(current, fields), false);
  };

  return {
    save,
    /** Stores the note and shows it; false when the draft was empty and nothing is kept. */
    async finish(next: Draft, archived = false): Promise<boolean> {
      const writes = [save(next)];
      const note = find(state, id);
      if (note) {
        state().record({ type: 'create', note: mine ?? note });
        // Its own step, so Undo leaves the note in Notes; before the grid shows it, so it never flashes there.
        if (archived) writes.push(state().dispatch(updateOp(note, { archived: true, pinned: false })));
      }
      state().setComposing(null);
      id = null;
      last = null;
      mine = null;
      await Promise.all(writes);
      return note !== undefined;
    },
  };
}
