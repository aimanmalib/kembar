import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { composeSession, editSession } from '../src/store/drafts.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { NoteBody } from '../src/store/model.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import { note } from './fixtures/notes.ts';

const seed: Seed = { labels: [], notes: [{ title: 'Seed', text: 'one' }] };
const text = (t: string): NoteBody => ({ kind: 'text', text: t });
const EDIT = '2026-02-01T10:00:00.000Z';
const now = () => new Date(EDIT);

async function setup() {
  const storage = memoryStorage({ notes: [note('a', { body: text('old') })], labels: [] });
  let n = 0;
  const s = createNotesStore({ open: async () => storage, memory: () => memoryStorage(), channel: null, seed, now, newId: () => `new-${++n}` });
  await s.getState().init();
  const shown = (id: string) => s.getState().snapshot!.notes.find((x) => x.id === id);
  const stored = async () => (await storage.read()).notes;
  return { s, storage, shown, stored };
}

describe('editing a note', () => {
  it('stores each draft as it comes, and the whole session is one Undo step', async () => {
    const { s, shown, stored } = await setup();
    const session = editSession(s.getState, shown('a')!, now);
    await session.save({ title: 'a', body: text('old, more'), images: undefined });
    expect((await stored())[0]).toMatchObject({ body: text('old, more'), updatedAt: EDIT });
    expect(s.getState().history.undo).toHaveLength(0);
    await session.save({ title: 'A', body: text('old, more'), images: undefined });
    await session.finish({ title: 'A', body: text('old, more, end'), images: undefined });
    expect(s.getState().history.undo).toHaveLength(1);
    await s.getState().undo();
    expect(shown('a')).toEqual(note('a', { body: text('old') }));
    await s.getState().redo();
    expect(shown('a')).toMatchObject({ title: 'A', body: text('old, more, end'), updatedAt: EDIT });
  });

  it('typing that is taken back leaves no Undo step and the old "Edited" time', async () => {
    const { s, shown } = await setup();
    const session = editSession(s.getState, shown('a')!, now);
    await session.save({ title: 'a!', body: text('old'), images: undefined });
    await session.finish({ title: 'a', body: text('old'), images: undefined });
    expect(shown('a')).toEqual(note('a', { body: text('old') }));
    expect(s.getState().history.undo).toHaveLength(0);
  });

  it('writes nothing in answer to a change from another tab', async () => {
    const { s, storage, shown } = await setup();
    const session = editSession(s.getState, shown('a')!, now);
    const draft = { title: 'a', body: text('mine'), images: undefined };
    await session.save(draft);
    await storage.commit([], [{ ...shown('a')!, title: 'Theirs', body: text('theirs') }], []);
    await s.getState().refresh();
    const writes = storage.log.length;
    await session.save(draft);
    await session.finish(draft);
    expect(storage.log).toHaveLength(writes);
    expect(shown('a')).toMatchObject({ title: 'Theirs', body: text('theirs') });
  });
});

describe('writing a new note', () => {
  const empty = { title: '', body: text(''), images: undefined, pinned: false, color: 'default', reminder: null, labelIds: [] };

  it('stores one hidden note while typing and shows it, as one Undo step, at the end', async () => {
    const { s, shown, stored } = await setup();
    const session = composeSession(s.getState, now);
    await session.save(empty);
    expect(await stored()).toHaveLength(1);
    await session.save({ ...empty, title: 'Dra' });
    await session.save({ ...empty, title: 'Draft', color: 'teal', reminder: { at: EDIT, repeat: 'daily' } });
    expect(s.getState().composing).toBe('new-1');
    expect(await stored()).toHaveLength(2);
    expect(shown('new-1')).toMatchObject({ title: 'Draft', color: 'teal', reminder: EDIT, repeat: 'daily' });
    expect(await session.finish({ ...empty, title: 'Draft 2' })).toBe(true);
    expect(s.getState().composing).toBeNull();
    expect(shown('new-1')).toMatchObject({ title: 'Draft 2', color: 'default', reminder: null });
    expect(shown('new-1')?.repeat).toBeUndefined();
    expect(s.getState().history.undo).toHaveLength(1);
    await s.getState().undo();
    expect(shown('new-1')).toBeUndefined();
  });

  it('a draft emptied again leaves nothing behind', async () => {
    const { s, stored } = await setup();
    const session = composeSession(s.getState, now);
    await session.save({ ...empty, title: 'x' });
    expect(await session.finish(empty)).toBe(false);
    expect((await stored()).map((x) => x.id)).toEqual(['a']);
    expect(s.getState()).toMatchObject({ composing: null, history: { undo: [] } });
  });

  it('archiving is a second step and the note is never shown unarchived', async () => {
    const { s, shown } = await setup();
    const flashes: boolean[] = [];
    s.subscribe((st) => flashes.push(st.composing === null && st.snapshot!.notes.some((x) => x.id === 'new-1' && !x.archived)));
    await composeSession(s.getState, now).finish({ ...empty, title: 'Away', pinned: true }, true);
    expect(flashes).not.toContain(true);
    expect(shown('new-1')).toMatchObject({ archived: true, pinned: false });
    await s.getState().undo();
    expect(shown('new-1')).toMatchObject({ archived: false, pinned: true });
  });
});
