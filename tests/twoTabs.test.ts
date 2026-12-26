// Undo with a second tab on the same notes (ADR 0052): each case is two stores
// over one storage, joined as two tabs are.
import { describe, expect, it } from 'vitest';
import settings from '../src/data/checkRun.json';
import seedJson from '../src/data/seed.json';
import ui from '../src/data/ui.json';
import { materialize, type Seed } from '../src/data/seed.ts';
import { randomChange } from '../src/checks/changes.ts';
import type { Check, Outcome } from '../src/checks/checks.ts';
import { random } from '../src/checks/random.ts';
import { tabs } from '../src/checks/tabs.ts';
import { composeSession, editSession } from '../src/store/drafts.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { Label, Note, NoteBody, Snapshot } from '../src/store/model.ts';
import { createNotesStore, type NotesStore, type SyncChannel } from '../src/store/notesStore.ts';
import { apply, invert, onlyMine, updateOp, type Op } from '../src/store/ops.ts';
import { historyText } from '../src/store/walkHistory.ts';
import { note } from './fixtures/notes.ts';

const text = (t: string): NoteBody => ({ kind: 'text', text: t });
const LATER = '2026-02-01T11:00:00.000Z';

async function twoTabs(notes: Note[], labels: Label[] = []) {
  const storage = memoryStorage({ notes, labels });
  const listeners: ((e: { data: unknown }) => void)[][] = [[], []];
  const tab = async (me: number): Promise<NotesStore> => {
    let n = 0;
    const channel: SyncChannel = {
      postMessage: (data) => listeners[1 - me]!.forEach((fn) => fn({ data })),
      addEventListener: (_type, fn) => void listeners[me]!.push(fn),
      close: () => undefined,
    };
    const store = createNotesStore({
      open: async () => storage,
      memory: () => memoryStorage(),
      channel,
      seed: { labels: [], notes: [] },
      now: () => new Date(me === 0 ? '2026-02-01T10:00:00.000Z' : LATER),
      newId: () => `note-${me}-${++n}`,
      newLabelId: () => `label-${me}-${++n}`,
    });
    await store.getState().init();
    return store;
  };
  const a = await tab(0);
  const b = await tab(1);
  /** Both tabs show what is stored; returns it. */
  const settled = async () => {
    for (const s of [a, b]) {
      await s.getState().flushed();
      await s.getState().refresh();
    }
    const stored = await storage.read();
    const sorted = (s: Snapshot) => [...s.notes].sort((x, y) => x.id.localeCompare(y.id));
    for (const s of [a, b]) {
      expect(sorted(s.getState().snapshot!)).toEqual(sorted(stored));
      expect(s.getState().snapshot!.labels).toEqual(stored.labels);
    }
    return { note: (id: string) => stored.notes.find((n) => n.id === id), labels: stored.labels.map((l) => l.name) };
  };
  return { a, b, settled };
}

describe('undo with another tab open', () => {
  it('different fields: the other tab keeps its pin, and nothing was in the way', async () => {
    const { a, b, settled } = await twoTabs([note('n')]);
    await a.getState().patch('n', { color: 'red' });
    await settled();
    await b.getState().patch('n', { pinned: true });
    await settled();
    const walked = a.getState().walk('undo');
    expect(walked).toMatchObject({ kept: 0 });
    expect(historyText('undo', walked)).toBe('Background change undone');
    expect((await settled()).note('n')).toMatchObject({ color: 'default', pinned: true });
  });

  it('the same text: what the other tab added stays, and the message says why', async () => {
    const { a, b, settled } = await twoTabs([note('n', { body: text('milk') })]);
    await a.getState().patch('n', { body: text('milk, eggs') });
    await settled();
    await b.getState().patch('n', { body: text('milk, eggs, tea') });
    await settled();
    const walked = a.getState().walk('undo');
    expect(historyText('undo', walked)).toBe(ui.history.undoOvertaken);
    expect((await settled()).note('n')).toMatchObject({ body: text('milk, eggs, tea'), updatedAt: LATER });
    // Nothing ran, so there is nothing to redo.
    expect(a.getState().history).toEqual({ undo: [], redo: [] });
  });

  it('the same colour field: the newer colour stays', async () => {
    const { a, b, settled } = await twoTabs([note('n')]);
    await a.getState().patch('n', { color: 'red' });
    await settled();
    await b.getState().patch('n', { color: 'teal' });
    await settled();
    await a.getState().undo();
    expect((await settled()).note('n')?.color).toBe('teal');
    await b.getState().undo();
    expect((await settled()).note('n')?.color).toBe('red');
  });

  it('a label made in each tab: undo takes back only its own', async () => {
    const { a, b, settled } = await twoTabs([note('n')], [{ id: 'l', name: 'Old' }]);
    await a.getState().createLabel('From A');
    await settled();
    await b.getState().createLabel('From B');
    await settled();
    await a.getState().undo();
    expect((await settled()).labels).toEqual(['Old', 'From B']);
    await a.getState().redo();
    expect((await settled()).labels.sort()).toEqual(['From A', 'From B', 'Old']);
  });

  it('a bulk archive: the note the other tab moved to Trash stays there, the rest come back', async () => {
    const { a, b, settled } = await twoTabs(['x', 'y', 'z'].map((id) => note(id)));
    await a.getState().patchMany(['x', 'y', 'z'], { archived: true });
    await settled();
    await b.getState().trash('y');
    await settled();
    await a.getState().undo();
    const now = await settled();
    expect(['x', 'y', 'z'].map((id) => now.note(id)?.archived)).toEqual([false, false, false]);
    expect(now.note('y')?.trashedAt).toBe(LATER);
  });

  it('a bulk colour: a note recoloured elsewhere is kept, and redo leaves it alone too', async () => {
    const { a, b, settled } = await twoTabs(['x', 'y'].map((id) => note(id)));
    await a.getState().patchMany(['x', 'y'], { color: 'red' });
    await settled();
    await b.getState().patch('y', { color: 'teal' });
    await settled();
    const walked = a.getState().walk('undo');
    expect(historyText('undo', walked)).toBe('Background change undone. A change from another tab was kept.');
    let now = await settled();
    expect([now.note('x')?.color, now.note('y')?.color]).toEqual(['default', 'teal']);
    // Even when the other tab puts the old colour back: that part of the step never ran here.
    await b.getState().patch('y', { color: 'default' });
    await settled();
    await a.getState().redo();
    now = await settled();
    expect([now.note('x')?.color, now.note('y')?.color]).toEqual(['red', 'default']);
  });

  it('a new note the other tab has written on is not deleted by undo', async () => {
    const { a, b, settled } = await twoTabs([]);
    const id = (await a.getState().create({ title: 'Trip', body: text('') }))!;
    await settled();
    await b.getState().patch(id, { body: text('pack a coat') });
    await settled();
    await a.getState().undo();
    expect((await settled()).note(id)?.body).toEqual(text('pack a coat'));
  });

  it('an editor or composer closed after the other tab wrote does not claim its words', async () => {
    const { a, b, settled } = await twoTabs([note('n', { title: 'T', body: text('old') })]);
    const editor = editSession(a.getState, a.getState().snapshot!.notes[0]!);
    const typed = { title: 'T', body: text('mine'), images: undefined };
    await editor.save(typed);
    const composer = composeSession(a.getState);
    const draft = { title: 'New', body: text('mine') };
    await composer.save(draft);
    await settled();
    const made = a.getState().composing!;
    await b.getState().patch('n', { body: text('theirs') });
    await b.getState().patch(made, { body: text('theirs') });
    await settled();
    await editor.finish(typed);
    await composer.finish(draft);
    await a.getState().undo();
    await a.getState().undo();
    const now = await settled();
    expect(now.note('n')?.body).toEqual(text('theirs'));
    expect(now.note(made)?.body).toEqual(text('theirs'));
  });
});

describe('onlyMine', { timeout: 60_000 }, () => {
  const labels: Label[] = [{ id: 'p', name: 'P' }, { id: 'q', name: 'Q' }];
  const at = (over: Partial<Note>, l = labels): Snapshot => ({ notes: [note('n', over)], labels: l });
  const undo = (patch: Partial<Note>, from: Partial<Note> = {}) => invert(updateOp(note('n', from), patch)!);

  it('leaves every one of 2,000 random changes whole when no other tab wrote', () => {
    const rnd = random(7);
    let now = materialize(seedJson as Seed, new Date(settings.startAt));
    const steps: Op[] = [];
    for (let n = 1; n <= 2000; n++) {
      const op = randomChange({ snapshot: now, rnd, n, settings, engine: { apply, invert } });
      now = apply(now, op);
      steps.push(op);
      expect(onlyMine(invert(op), now)).toEqual({ op: invert(op), kept: 0 });
    }
    for (const op of steps.reverse()) {
      expect(onlyMine(invert(op), now)).toEqual({ op: invert(op), kept: 0 });
      now = apply(now, invert(op));
    }
  });

  it('a value that is already back is dropped without a word', () => {
    expect(onlyMine(undo({ color: 'red' }), at({ color: 'default' }))).toEqual({ op: null, kept: 0 });
  });

  it('takes off and puts back only the labels of its own step', () => {
    const added = onlyMine(undo({ labelIds: ['p'] }), at({ labelIds: ['p', 'q'] }));
    expect(added).toMatchObject({ kept: 0, op: { after: { labelIds: ['q'] } } });
    const removed = onlyMine(undo({ labelIds: [] }, { labelIds: ['p'] }), at({ labelIds: ['q'] }));
    expect(removed).toMatchObject({ kept: 0, op: { after: { labelIds: ['q', 'p'] } } });
    // The label itself is gone: the note does not get an id that names nothing.
    expect(onlyMine(undo({ labelIds: [] }, { labelIds: ['p'] }), at({ labelIds: [] }, []))).toEqual({ op: null, kept: 1 });
  });

  it('a label renamed or used elsewhere is not removed, and an old name taken elsewhere is not given twice', () => {
    const create: Op = { type: 'labels', before: [labels[0]!], after: labels };
    const now = (l: Label[], over: Partial<Note> = {}) => at(over, l);
    expect(onlyMine(invert(create), now([labels[0]!, { id: 'q', name: 'Q2' }]))).toEqual({ op: null, kept: 1 });
    expect(onlyMine(invert(create), now(labels, { labelIds: ['q'] }))).toEqual({ op: null, kept: 1 });
    const rename: Op = { type: 'labels', before: labels, after: [labels[0]!, { id: 'q', name: 'R' }] };
    expect(onlyMine(invert(rename), now([labels[0]!, { id: 'q', name: 'S' }]))).toEqual({ op: null, kept: 1 });
    const retaken = [labels[0]!, { id: 'q', name: 'R' }, { id: 'z', name: 'q' }];
    expect(onlyMine(invert(rename), now(retaken))).toEqual({ op: null, kept: 1 });
    const gone: Op = { type: 'labels', before: labels, after: [labels[0]!] };
    expect(onlyMine(invert(gone), now([labels[0]!, { id: 'z', name: 'q' }]))).toEqual({ op: null, kept: 1 });
  });

  it('the time and the repeat of a reminder stay together', () => {
    const set = undo({ reminder: 'mon', repeat: 'weekly' });
    expect(onlyMine(set, at({ reminder: 'tue', repeat: 'weekly' }))).toEqual({ op: null, kept: 1 });
  });

  it('a place or time overtaken elsewhere is not reported, and a note that is gone is', () => {
    expect(onlyMine(undo({ order: 5 }), at({ order: 9 }))).toEqual({ op: null, kept: 0 });
    expect(onlyMine(undo({ color: 'red' }), { notes: [], labels })).toEqual({ op: null, kept: 1 });
    expect(onlyMine({ type: 'create', note: note('n') }, at({}))).toEqual({ op: null, kept: 0 });
  });
});

describe('bulk actions', () => {
  it('change each note once, which onlyMine counts on', async () => {
    const { a } = await twoTabs(['x', 'y', 'z'].map((id, i) => note(id, { labelIds: ['l'], order: i })), [{ id: 'l', name: 'L' }]);
    const s = a.getState();
    const all = ['x', 'y', 'z'];
    await s.patchMany(all, { color: 'red' });
    await s.togglePinMany(all);
    await s.setReminder(all, { at: LATER, repeat: 'daily' });
    await s.toggleLabelMany(all, 'l');
    await s.toggleLabelMany(all, 'l');
    await s.move(['z', 'y', 'x'], 'z', 2);
    await s.copyMany(all);
    await s.trashMany(all);
    await s.deleteLabel('l');
    const steps = a.getState().history.undo;
    expect(steps).toHaveLength(9);
    for (const step of steps) {
      const ids = step.type === 'batch' ? step.ops.flatMap((op) => (op.type === 'update' ? op.id : 'note' in op ? op.note.id : [])) : [];
      expect(ids.length).toBeGreaterThan(1);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

// Hundreds of pairs a run: a busy machine needs longer than the default 5 s.
describe('two-tab check', { timeout: 60_000 }, () => {
  const start = materialize(seedJson as Seed, new Date(settings.startAt));
  const run = (seed: number, mine?: typeof onlyMine): Outcome => {
    const check: Check = tabs(start, random(seed), settings, mine);
    for (;;) {
      const step = check.next();
      if (step.done) return step.value;
    }
  };

  it('passes on the undo of the app, for many seeds', () => {
    for (let seed = 0; seed < 8; seed++) expect(run(seed), `seed ${seed}`).toEqual({ ok: true, key: 'tabsPassed', values: { pairs: settings.pairs } });
  });

  it('fails on an undo that overwrites the other tab, and on one that does nothing', () => {
    for (const seed of [1, 2, 3]) {
      expect(run(seed, (op) => ({ op, kept: 0 }))).toMatchObject({ ok: false, key: 'tabsFailed' });
      expect(run(seed, () => ({ op: null, kept: 0 }))).toMatchObject({ ok: false, key: 'tabsStill' });
    }
  });
});
