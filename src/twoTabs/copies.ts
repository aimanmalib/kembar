// The two copies of the app on /two-tabs (ADR 0064). Each copy is the whole app
// in a frame and offers its store to the page around it. The page fills the test
// database, plays the steps through the functions the app's own buttons call, and
// reads the notes back from both copies.
import { copyHome, side, type Side } from '../app/dossier.ts';
import rules from '../data/rules.json';
import seedJson from '../data/seed.json';
import { materialize, type Seed } from '../data/seed.ts';
import ui from '../data/ui.json';
import { connect, idbStorage, TRY_DB_NAME } from '../store/db.ts';
import type { Snapshot } from '../store/model.ts';
import type { NotesStore } from '../store/notesStore.ts';
import { notesStore, TRY_CHANNEL } from '../store/useNotes.ts';
import { walkHistory } from '../store/walkHistory.ts';

type Copy = { notes: NotesStore; undo(): Promise<void> };

declare global {
  interface Window {
    kembarCopy?: Copy;
  }
}

/** In a copy: lets the page around it use this store. Called before the frame's `load`. */
export function offerCopy(): void {
  if (!side) return;
  window.kembarCopy = {
    notes: notesStore,
    undo: async () => {
      await walkHistory('undo')?.stored;
    },
  };
}

/** Puts the ten demo notes into the test database. Done before either copy opens it, so the two never race to fill it. */
export async function fillTestStore(): Promise<void> {
  const db = await connect(TRY_DB_NAME);
  try {
    await idbStorage(db).replaceAll(materialize(seedJson as Seed, new Date()));
  } finally {
    db.close();
  }
  // Another tab may have this page open: its copies read the notes again.
  const channel = new BroadcastChannel(TRY_CHANNEL);
  channel.postMessage({ type: 'changed', from: 'page' });
  channel.close();
}

/** `both`: what the row holds once the right copy has undone its change too, where that differs. */
export type Row = Omit<(typeof ui.twoTabs.rows)[number], 'both'> & { both?: { after: string; color: string } | undefined };
export const ROWS: Row[] = ui.twoTabs.rows;

/** The id each row's note has in the demo notes (see materialize); it stays when the note is renamed. */
const idOf = (row: Row) => `note-${seedJson.notes.findIndex((n) => n.title === row.note) + 1}`;

export type Seen = { title: string; color: string } | null;
/** What the page knows of one copy: the note of each row, and whether the last thing it did was an undo. */
export type View = { rows: Seen[]; undone: boolean };

export function viewOf(snapshot: Snapshot, undone: boolean): View {
  const rows = ROWS.map((row) => {
    const note = snapshot.notes.find((n) => n.id === idOf(row) && !n.trashedAt && !n.archived);
    return note ? { title: note.title, color: note.color } : null;
  });
  return { rows, undone };
}

export type Views = Record<Side, View | null>;

const same = (a: Seen | undefined, b: Seen | undefined) => a?.title === b?.title && a?.color === b?.color;

/** Both copies have undone their newest change. */
export const bothUndid = ({ left, right }: Views): boolean => left?.undone === true && right?.undone === true;

/** What undo leaves in a row, now that one copy, or both, has undone. */
export const afterText = (views: Views, row: Row): string => (bothUndid(views) && row.both ? row.both.after : row.after);

/** Whether row `i` holds, in both copies, what the table says undo leaves. */
export function asWritten(views: Views, i: number): boolean {
  const { left, right } = views;
  const row = ROWS[i];
  if (!row || left?.undone !== true) return false;
  const end = bothUndid(views) && row.both ? { ...row.end, color: row.both.color } : row.end;
  return [left, right].every((v) => same(v?.rows[i], end));
}

const words = ui.twoTabs;

function describe(seen: Seen | undefined, row: Row): string {
  if (!seen) return words.gone;
  const color = seen.color === 'default' ? words.noColor : seen.color;
  return seen.title === row.note ? color : `${color}, “${seen.title}”`;
}

/** What the note of row `i` holds now, in one phrase when the copies agree; empty until both are open. */
export function nowText({ left, right }: Views, i: number): string {
  const row = ROWS[i];
  if (!left || !right || !row) return '';
  if (same(left.rows[i], right.rows[i])) return words.now.replace('{what}', describe(left.rows[i], row));
  return words.nowApart.replace('{left}', describe(left.rows[i], row)).replace('{right}', describe(right.rows[i], row));
}

export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function until(ok: () => boolean): Promise<void> {
  const end = Date.now() + rules.twoTabs.waitMs;
  while (!ok()) {
    if (Date.now() > end) throw new Error('two-tabs: the copies did not get there');
    await pause(rules.twoTabs.pollMs);
  }
}

export type Frames = Record<Side, HTMLIFrameElement | null>;

const copyIn = (frame: HTMLIFrameElement | null) => frame?.contentWindow?.kembarCopy;

/** Tells `seen` what the copy in `frame` holds, now and after every change, until the frame is taken away. */
export function watchCopy(frame: HTMLIFrameElement, seen: (view: View) => void): void {
  const notes = copyIn(frame)?.notes;
  if (!notes) return;
  const tell = () => {
    const { snapshot, history } = notes.getState();
    if (snapshot && frame.isConnected) seen(viewOf(snapshot, history.redo.length > 0));
  };
  notes.subscribe(tell);
  tell();
}

/** True when nothing was done in either copy since it opened. */
export const untouched = (frames: Frames): boolean =>
  (['left', 'right'] as const).every((s) => {
    const at = frames[s]?.contentWindow?.location;
    const state = copyIn(frames[s])?.notes.getState();
    if (!at || !state) return false;
    return `${at.pathname}${at.search}` === copyHome(s) && !state.composing && !state.history.undo.length && !state.history.redo.length;
  });

/** Waits until both copies have drawn their notes, then scrolls each to the first note of the table. */
export async function showRows(frames: Frames): Promise<void> {
  const [first] = ROWS;
  for (const s of ['left', 'right'] as const) {
    const card = () => frames[s]?.contentDocument?.querySelector(`[data-laid-out="true"] [data-note-id="${first ? idOf(first) : ''}"]`);
    await until(() => Boolean(card()));
    const view = frames[s]?.contentWindow;
    const header = frames[s]?.contentDocument?.querySelector('header')?.getBoundingClientRect().height ?? 0;
    const top = card()?.getBoundingClientRect().top ?? 0;
    view?.scrollBy({ top: top - header - rules.twoTabs.gapPx, behavior: 'instant' });
  }
}

/** The four steps, one after the other; `at` hears the number of each as it begins. */
export async function playSteps(frames: Frames, at: (step: number) => void): Promise<void> {
  const left = copyIn(frames.left);
  const right = copyIn(frames.right);
  if (!left || !right) throw new Error('two-tabs: a copy is missing');
  const [, ideas, quotes] = ROWS;
  if (!ideas || !quotes) return;
  const shown = (copy: Copy) => {
    const { snapshot } = copy.notes.getState();
    return snapshot && JSON.stringify(viewOf(snapshot, false).rows);
  };
  const step = async (n: number, run: () => Promise<unknown>) => {
    at(n);
    await pause(rules.twoTabs.stepMs);
    await run();
    await until(() => shown(left) === shown(right));
  };
  await step(1, () => left.notes.getState().patchMany(ROWS.map(idOf), { color: ideas.left }));
  await step(2, async () => {
    const { patch } = right.notes.getState();
    await patch(idOf(ideas), { title: ideas.end.title });
    await patch(idOf(quotes), { color: quotes.right });
  });
  await step(3, () => left.undo());
  // Time to read the table before the last step changes it.
  await pause(rules.twoTabs.readMs);
  await step(4, () => right.undo());
}
