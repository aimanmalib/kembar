// Two tabs that write before either has heard of the other (ADR 0056): each
// change is run on what is stored by then, so neither takes the other away.
import { describe, expect, it } from 'vitest';
import settings from '../src/data/checkRun.json';
import seedJson from '../src/data/seed.json';
import { materialize, type Seed } from '../src/data/seed.ts';
import { randomChange } from '../src/checks/changes.ts';
import { random } from '../src/checks/random.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { Label, Note, NoteBody } from '../src/store/model.ts';
import { createNotesStore, type NotesState } from '../src/store/notesStore.ts';
import { onStored } from '../src/store/onStored.ts';
import { apply, invert } from '../src/store/ops.ts';
import { note } from './fixtures/notes.ts';
import { LATER, twoTabs } from './fixtures/twoTabs.ts';

const text = (t: string): NoteBody => ({ kind: 'text', text: t });
const labels: Label[] = [{ id: 'p', name: 'P' }, { id: 'q', name: 'Q' }];
type Act = (s: NotesState) => Promise<unknown>;

/** Both tabs act before either has read storage again; the first to act writes first. */
async function together(notes: Note[], list: Label[], first: Act, second: Act) {
  const { a, b, settled, storage } = await twoTabs(notes, list);
  await Promise.all([first(a.getState()), second(b.getState())]);
  return { ...(await settled()), a, b, settled, log: storage.log };
}

/** The same two acts in both orders of writing. */
async function eitherOrder(notes: Note[], list: Label[], one: Act, two: Act) {
  return [await together(notes, list, one, two), await together(notes, list, two, one)];
}

describe('two tabs that write at the same moment', () => {
  it('a colour in one and a pin in the other are both kept', async () => {
    for (const now of await eitherOrder([note('n')], [], (s) => s.patch('n', { color: 'red' }), (s) => s.patch('n', { pinned: true }))) {
      expect(now.note('n')).toMatchObject({ color: 'red', pinned: true });
    }
  });

  it('a bulk archive does not take back the text written in the other tab', async () => {
    const all = ['x', 'y', 'z'];
    const start = all.map((id) => note(id));
    for (const now of await eitherOrder(start, [], (s) => s.patchMany(all, { archived: true }), (s) => s.patch('y', { body: text('new') }))) {
      expect(all.map((id) => now.note(id)?.archived)).toEqual([true, true, true]);
      expect(now.note('y')?.body).toEqual(text('new'));
    }
  });

  it('a label put on the same note in each tab: the note has both', async () => {
    for (const now of await eitherOrder([note('n')], labels, (s) => s.toggleLabel('n', 'p'), (s) => s.toggleLabel('n', 'q'))) {
      expect([...now.note('n')!.labelIds].sort()).toEqual(['p', 'q']);
    }
  });

  it('a label made in each tab: the list has both, and one name is not given twice', async () => {
    const made = await together([], labels, (s) => s.createLabel('From A'), (s) => s.createLabel('From B'));
    expect([...made.labels].sort()).toEqual(['From A', 'From B', 'P', 'Q']);
    const twice = await together([], labels, (s) => s.createLabel('Work'), (s) => s.createLabel('work'));
    expect(twice.labels).toEqual(['P', 'Q', 'Work']);
    const renamed = await together([], labels, (s) => s.renameLabel('p', 'Work'), (s) => s.renameLabel('q', 'work'));
    expect(renamed.labels).toEqual(['Work', 'Q']);
  });

  it('a label renamed in one tab and another deleted in the other', async () => {
    for (const now of await eitherOrder([], labels, (s) => s.renameLabel('p', 'P2'), (s) => s.deleteLabel('q'))) {
      expect(now.labels).toEqual(['P2']);
    }
  });

  it('a label deleted just before the other tab puts it on a note is not on that note', async () => {
    const now = await together([note('n')], labels, (s) => s.deleteLabel('p'), (s) => s.toggleLabel('n', 'p'));
    expect(now.labels).toEqual(['Q']);
    expect(now.note('n')?.labelIds).toEqual([]);
  });

  it('a note deleted forever in one tab does not come back when the other changes it', async () => {
    const trashed = note('n', { trashedAt: LATER });
    for (const now of await eitherOrder([trashed, note('m')], [], (s) => s.deleteForever(['n']), (s) => s.restore('n'))) {
      expect(now.note('n')).toBeUndefined();
      expect(now.note('m')).toBeDefined();
    }
    // The change that came too late is not in the log either.
    const late = await together([trashed], [], (s) => s.deleteForever(['n']), (s) => s.restore('n'));
    expect(late.log.map(({ op }) => op.type)).toEqual(['delete']);
  });

  it('a reminder keeps the time and the repeat of one tab', async () => {
    const daily = { at: '2026-03-01T08:00:00.000Z', repeat: 'daily' as const };
    const once = { at: '2026-03-02T08:00:00.000Z' };
    const start = [note('n', { reminder: daily.at })];
    const now = await together(start, [], (s) => s.setReminder(['n'], daily), (s) => s.setReminder(['n'], once));
    expect(now.note('n')).toMatchObject({ reminder: once.at });
    expect(now.note('n')?.repeat).toBeUndefined();
  });

  it('undo afterwards takes back only the own change', async () => {
    const { a, settled } = await together([note('n')], [], (s) => s.patch('n', { color: 'red' }), (s) => s.patch('n', { pinned: true }));
    await a.getState().undo();
    expect((await settled()).note('n')).toMatchObject({ color: 'default', pinned: true });
  });
});

describe('onStored', { timeout: 60_000 }, () => {
  it('leaves 2,000 random changes and their undo as they are when no other tab wrote', () => {
    const rnd = random(11);
    let now = materialize(seedJson as Seed, new Date(settings.startAt));
    for (let n = 1; n <= 2000; n++) {
      const op = randomChange({ snapshot: now, rnd, n, settings, engine: { apply, invert } });
      expect(onStored(op, now)).toEqual(op);
      const next = apply(now, op);
      expect(onStored(invert(op), next)).toEqual(invert(op));
      now = next;
    }
  });
});

describe('a change that builds on a refused one', () => {
  it('waits for it, so a new note is stored with its later text and its new label', async () => {
    const base = memoryStorage({ notes: [note('a')], labels: [] });
    const disk = { full: false };
    const store = createNotesStore({
      open: async () => ({ ...base, commit: async (entries, put) => (disk.full ? Promise.reject(new Error('full')) : base.commit(entries, put)) }),
      memory: () => memoryStorage(),
      channel: null,
      seed: { labels: [], notes: [] },
    });
    const s = store.getState();
    await s.init();
    disk.full = true;
    const id = (await s.create({ title: 'New', body: text('one') }))!;
    const label = (await s.createLabel('Fresh'))!;
    // Another tab colours a note meanwhile; the refused changes must not undo that.
    await base.commit([], [note('a', { color: 'teal' })]);
    disk.full = false;
    await Promise.all([s.patch(id, { body: text('two') }), s.toggleLabel('a', label)]);
    expect(store.getState().unsaved).toBe(false);
    const stored = await base.read();
    expect(stored.notes.find((n) => n.id === id)?.body).toEqual(text('two'));
    expect(stored.notes.find((n) => n.id === 'a')).toMatchObject({ color: 'teal', labelIds: [label] });
    expect(stored.labels.map((l) => l.name)).toEqual(['Fresh']);
  });
});
