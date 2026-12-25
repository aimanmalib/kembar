import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { memoryStorage } from '../src/store/memory.ts';
import { createNotesStore, type SyncChannel } from '../src/store/notesStore.ts';
import { note } from './fixtures/notes.ts';

// Frozen fixture seed (shape only; the real seed.json belongs to the owner).
const seed: Seed = { labels: ['L'], notes: [{ title: 'First', text: 'one' }, { title: 'Second', list: [['a', false]] }] };
const at = (iso: string) => () => new Date(iso);

/** Two in-process channels wired to each other, like BroadcastChannel across tabs. */
function channelPair(): [SyncChannel, SyncChannel] {
  const listeners: [((e: { data: unknown }) => void)[], ((e: { data: unknown }) => void)[]] = [[], []];
  const make = (me: 0 | 1): SyncChannel => ({
    postMessage: (data) => listeners[me === 0 ? 1 : 0].forEach((fn) => fn({ data })),
    addEventListener: (_t, fn) => void listeners[me].push(fn),
    close: () => undefined,
  });
  return [make(0), make(1)];
}

function store(opts: { storage?: ReturnType<typeof memoryStorage>; channel?: SyncChannel; failOpen?: boolean; now?: string } = {}) {
  const storage = opts.storage ?? memoryStorage();
  let n = 0;
  const s = createNotesStore({
    open: async () => {
      if (opts.failOpen) throw new Error('blocked');
      return storage;
    },
    memory: () => memoryStorage(),
    channel: opts.channel ?? null,
    seed,
    now: at(opts.now ?? '2026-02-01T10:00:00.000Z'),
    newId: () => `new-${++n}`,
  });
  return { s, storage };
}

describe('notes store', () => {
  it('seeds an empty storage once and reports ready', async () => {
    const { s, storage } = store();
    await s.getState().init();
    expect(s.getState().status).toBe('ready');
    expect((await storage.read()).notes).toHaveLength(seed.notes.length);
  });

  it('falls back to memory mode with the seed when storage cannot open (C05)', async () => {
    const { s } = store({ failOpen: true });
    await s.getState().init();
    expect(s.getState().status).toBe('memory');
    expect(s.getState().snapshot?.notes).toHaveLength(seed.notes.length);
  });

  it('W01: creates non-empty notes, discards empty drafts, and logs each operation', async () => {
    const { s, storage } = store();
    await s.getState().init();
    expect(await s.getState().create({ title: '', body: { kind: 'text', text: '  ' } })).toBeNull();
    const id = await s.getState().create({ title: 'Hello', body: { kind: 'text', text: 'world' }, pinned: true });
    await s.getState().flushed();
    expect(s.getState().saving).toBe(0);
    expect(id).toBe('new-1');
    const saved = (await storage.read()).notes.find((n) => n.id === id);
    expect(saved).toMatchObject({ title: 'Hello', pinned: true, archived: false, trashedAt: null });
    expect(storage.log.map((e) => e.op.type)).toEqual(['create']);
  });

  it('W03/W04/W05/W08: content edits move updatedAt, pin/colour/archive do not', async () => {
    const storage = memoryStorage({ notes: [note('a')], labels: [] });
    const { s } = store({ storage });
    await s.getState().init();
    await s.getState().patch('a', { pinned: true, color: 'red' });
    await s.getState().patch('a', { archived: true, pinned: false });
    let a = (await storage.read()).notes[0]!;
    expect(a).toMatchObject({ pinned: false, color: 'red', archived: true, updatedAt: note('a').updatedAt });
    await s.getState().patch('a', { title: 'Renamed' });
    a = (await storage.read()).notes[0]!;
    expect(a.title).toBe('Renamed');
    expect(a.updatedAt).toBe('2026-02-01T10:00:00.000Z');
    expect(storage.log).toHaveLength(3);
  });

  it('W09: trash unpins, restore returns, delete forever and empty trash remove from storage', async () => {
    const storage = memoryStorage({ notes: [note('a', { pinned: true }), note('b'), note('c')], labels: [] });
    const { s } = store({ storage });
    await s.getState().init();
    await s.getState().trash('a');
    expect((await storage.read()).notes.find((n) => n.id === 'a')).toMatchObject({ pinned: false, trashedAt: '2026-02-01T10:00:00.000Z' });
    await s.getState().restore('a');
    expect((await storage.read()).notes.find((n) => n.id === 'a')?.trashedAt).toBeNull();
    await s.getState().trash('a');
    await s.getState().deleteForever(['a']);
    await s.getState().trash('b');
    await s.getState().trash('c');
    await s.getState().emptyTrash();
    expect((await storage.read()).notes).toEqual([]);
  });

  it('W09: notes in Trash for the configured days are deleted on load', async () => {
    const storage = memoryStorage({
      notes: [note('old', { trashedAt: '2026-01-20T00:00:00.000Z' }), note('new', { trashedAt: '2026-01-30T00:00:00.000Z' })],
      labels: [],
    });
    const { s } = store({ storage });
    await s.getState().init();
    await s.getState().flushed();
    expect((await storage.read()).notes.map((n) => n.id)).toEqual(['new']);
  });

  it('W14: a change in one tab reaches the other tab through the channel', async () => {
    const storage = memoryStorage();
    const [c1, c2] = channelPair();
    const t1 = store({ storage, channel: c1 }).s;
    const t2 = store({ storage, channel: c2 }).s;
    await t1.getState().init();
    await t2.getState().init();
    const id = await t1.getState().create({ title: 'From tab 1', body: { kind: 'text', text: '' } });
    await t1.getState().flushed();
    await new Promise((r) => setTimeout(r, 0));
    await t2.getState().flushed();
    expect(t2.getState().snapshot?.notes.some((n) => n.id === id)).toBe(true);
  });

  it('Reset demo replaces everything with the seed and clears the log', async () => {
    const { s, storage } = store();
    await s.getState().init();
    await s.getState().create({ title: 'Extra', body: { kind: 'text', text: '' } });
    await s.getState().reset();
    expect((await storage.read()).notes).toHaveLength(seed.notes.length);
    expect(storage.log).toEqual([]);
  });

  it('W10: undo and redo walk the history; a new change clears redo', async () => {
    const { s, storage } = store();
    await s.getState().init();
    const id = (await s.getState().create({ title: 'Undo me', body: { kind: 'text', text: '' } }))!;
    await s.getState().trash(id);
    expect(await s.getState().undo()).toBe(true);
    expect(s.getState().snapshot?.notes.find((n) => n.id === id)?.trashedAt).toBeNull();
    expect(await s.getState().redo()).toBe(true);
    expect(s.getState().snapshot?.notes.find((n) => n.id === id)?.trashedAt).not.toBeNull();
    await s.getState().undo();
    await s.getState().undo();
    expect(s.getState().snapshot?.notes.some((n) => n.id === id)).toBe(false);
    await s.getState().patch(s.getState().snapshot!.notes[0]!.id, { pinned: true });
    expect(s.getState().history.redo).toEqual([]);
    expect(await s.getState().redo()).toBe(false);
    await s.getState().flushed();
    // Undo and redo are ordinary operations in the stored log.
    expect(storage.log.length).toBe(s.getState().log.length);
    expect((await storage.read()).notes.some((n) => n.id === id)).toBe(false);
  });

  it('W10: a note deleted for good leaves the undo history, so no undo or redo brings it back', async () => {
    const storage = memoryStorage({ notes: [note('a'), note('b'), note('c')], labels: [] });
    const { s } = store({ storage });
    await s.getState().init();
    const made = (await s.getState().create({ title: 'Made here', body: { kind: 'text', text: '' } }))!;
    await s.getState().patchMany(['a', 'b'], { color: 'red' });
    await s.getState().trashMany([made, 'a']);
    await s.getState().deleteForever([made, 'a']);
    while (await s.getState().undo());
    const shown = () => s.getState().snapshot!.notes.map((n) => [n.id, n.color]).sort();
    expect(shown()).toEqual([['b', 'default'], ['c', 'default']]);
    while (await s.getState().redo());
    expect(shown()).toEqual([['b', 'red'], ['c', 'default']]);
    await s.getState().trash('c');
    await s.getState().emptyTrash();
    while (await s.getState().undo());
    expect(shown().map(([id]) => id)).toEqual(['b']);
    await s.getState().flushed();
    expect((await storage.read()).notes.map((n) => n.id)).toEqual(['b']);
  });

  it('W10 + W14: a note deleted for good in another tab leaves the undo history of this one', async () => {
    const storage = memoryStorage({ notes: [note('a'), note('b')], labels: [] });
    const [c1, c2] = channelPair();
    const t1 = store({ storage, channel: c1 }).s;
    const t2 = store({ storage, channel: c2 }).s;
    await t1.getState().init();
    await t2.getState().init();
    const made = (await t1.getState().create({ title: 'Made here', body: { kind: 'text', text: '' } }))!;
    await t1.getState().patchMany([made, 'b'], { color: 'red' });
    await t1.getState().trash(made);
    await expect.poll(() => t2.getState().snapshot?.notes.find((n) => n.id === made)?.trashedAt).toBeTruthy();
    await t2.getState().emptyTrash();
    await expect.poll(() => t1.getState().snapshot?.notes.length).toBe(2);
    // Only the other note's part of the shared step is left.
    expect(t1.getState().history.undo).toHaveLength(1);
    while (await t1.getState().undo());
    while (await t1.getState().redo());
    await t1.getState().flushed();
    expect((await storage.read()).notes.map((n) => [n.id, n.color]).sort()).toEqual([['a', 'default'], ['b', 'red']]);
  });

  it('W10 + W14: a change in another tab leaves the redo of a note this tab took back', async () => {
    const storage = memoryStorage({ notes: [note('a')], labels: [] });
    const [c1, c2] = channelPair();
    const t1 = store({ storage, channel: c1 }).s;
    const t2 = store({ storage, channel: c2 }).s;
    await t1.getState().init();
    await t2.getState().init();
    const made = (await t1.getState().create({ title: 'Made here', body: { kind: 'text', text: '' } }))!;
    await t1.getState().undo();
    await t2.getState().patch('a', { color: 'red' });
    await expect.poll(() => t1.getState().snapshot?.notes.find((n) => n.id === 'a')?.color).toBe('red');
    expect(await t1.getState().redo()).toBe(true);
    expect(t1.getState().snapshot!.notes.some((n) => n.id === made)).toBe(true);
  });

  it('W06: labels are created once per name, stored, renamed, deleted off notes, and undoable', async () => {
    const { s, storage } = store();
    await s.getState().init();
    const noteId = s.getState().snapshot!.notes[0]!.id;
    const id = (await s.getState().createLabel('Trips'))!;
    expect(await s.getState().createLabel('trips')).toBe(id);
    await s.getState().toggleLabel(noteId, id);
    expect(await s.getState().renameLabel(id, 'Travel')).toBe(true);
    await s.getState().flushed();
    let stored = await storage.read();
    expect(stored.labels.find((l) => l.id === id)?.name).toBe('Travel');
    expect(stored.notes.find((n) => n.id === noteId)?.labelIds).toContain(id);
    await s.getState().deleteLabel(id);
    await s.getState().flushed();
    stored = await storage.read();
    expect(stored.labels.some((l) => l.id === id)).toBe(false);
    expect(stored.notes.find((n) => n.id === noteId)?.labelIds).not.toContain(id);
    await s.getState().undo();
    await s.getState().flushed();
    stored = await storage.read();
    expect(stored.labels.find((l) => l.id === id)?.name).toBe('Travel');
    expect(stored.notes.find((n) => n.id === noteId)?.labelIds).toContain(id);
  });
});
