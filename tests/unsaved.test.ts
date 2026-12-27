import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { NoteStorage } from '../src/store/model.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import { touched } from '../src/store/ops.ts';
import { note } from './fixtures/notes.ts';

const seed: Seed = { labels: [], notes: [{ title: 'Seed', text: 'one' }] };

/** Memory storage whose commits can be refused, all of them or only those that put notes (a full disk). */
function setup() {
  const base = memoryStorage({ notes: [note('a'), note('b')], labels: [] });
  const disk = { refuse: 'none' as 'none' | 'puts' | 'all', opened: 0 };
  const storage = (): NoteStorage => ({
    ...base,
    async commit(entries, put) {
      if (disk.refuse === 'all' || (disk.refuse === 'puts' && entries.some(({ op }) => touched(op).put.size > 0))) throw new DOMException('full', 'QuotaExceededError');
      await base.commit(entries, put);
    },
  });
  const s = createNotesStore({
    open: async () => {
      disk.opened++;
      return storage();
    },
    memory: () => memoryStorage(),
    channel: null,
    seed,
  });
  const stored = async (id: string) => (await base.read()).notes.find((n) => n.id === id);
  const shown = (id: string) => s.getState().snapshot?.notes.find((n) => n.id === id);
  return { s, base, disk, stored, shown };
}

describe('changes that storage refuses', () => {
  it('are reported, stay on screen and are stored by a retry as they are by then', async () => {
    const { s, base, disk, stored, shown } = setup();
    await s.getState().init();
    disk.refuse = 'all';
    await s.getState().patch('a', { title: 'First try' });
    expect(s.getState()).toMatchObject({ unsaved: true, saving: 0 });
    await s.getState().patch('a', { title: 'Second try' });
    await s.getState().retrySave();
    expect(s.getState().unsaved).toBe(true);
    expect(shown('a')?.title).toBe('Second try');
    expect((await stored('a'))?.title).toBe('a');
    disk.refuse = 'none';
    await s.getState().retrySave();
    expect(s.getState().unsaved).toBe(false);
    expect((await stored('a'))?.title).toBe('Second try');
    expect(base.log).toHaveLength(2);
  });

  it('survive a re-read of storage, which another tab can trigger', async () => {
    const { s, base, disk, shown } = setup();
    await s.getState().init();
    disk.refuse = 'all';
    await s.getState().patch('a', { title: 'Only here' });
    await s.getState().deleteForever(['b']);
    await base.commit([], [note('c')]);
    await s.getState().refresh();
    expect(shown('a')?.title).toBe('Only here');
    expect(shown('b')).toBeUndefined();
    expect(shown('c')).toBeDefined();
  });

  it('go in with the next write that succeeds, such as a delete that frees space', async () => {
    const { s, disk, stored } = setup();
    await s.getState().init();
    disk.refuse = 'puts';
    await s.getState().patch('a', { title: 'Too big' });
    const freed = s.getState().deleteForever(['b']);
    await Promise.resolve();
    disk.refuse = 'none';
    await freed;
    expect(s.getState().unsaved).toBe(false);
    expect((await stored('a'))?.title).toBe('Too big');
    expect(await stored('b')).toBeUndefined();
  });

  it('are retried on a new connection when the old one stays closed', async () => {
    const { s, disk } = setup();
    await s.getState().init();
    disk.refuse = 'all';
    await s.getState().patch('a', { title: 'x' });
    await s.getState().retrySave();
    expect(disk.opened).toBe(2);
    expect(s.getState().unsaved).toBe(true);
  });

  it('a change made while storage is being read again is not overwritten by the older read', async () => {
    const { s, shown } = setup();
    await s.getState().init();
    const refreshing = s.getState().refresh();
    // The refresh awaits the queue first; this lands before its read returns.
    await Promise.resolve();
    const during = s.getState().patch('a', { title: 'Typed meanwhile' });
    await Promise.all([refreshing, during]);
    expect(shown('a')?.title).toBe('Typed meanwhile');
  });
});
