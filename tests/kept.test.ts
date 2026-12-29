// The undo history over a reload (ADR 0069): the store that goes leaves it, the next one takes it.
import { describe, expect, it } from 'vitest';
import { leave, take, type Kept, type TabStorage } from '../src/store/kept.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { Note, NoteStorage } from '../src/store/model.ts';
import { createNotesStore, type NotesStore, type SyncChannel } from '../src/store/notesStore.ts';
import { note } from './fixtures/notes.ts';

/** What `sessionStorage` does for one tab. */
function session(): TabStorage & { size(): number } {
  const items = new Map<string, string>();
  return {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
    size: () => items.size,
  };
}

/** Tabs over one storage. `open` starts a page; `close` is what the page does as it goes. */
function browser(notes: Note[], inner: NoteStorage = memoryStorage({ notes, labels: [] })) {
  const ears = new Map<number, (e: { data: unknown }) => void>();
  let pages = 0;
  const open = async (tab: TabStorage) => {
    const me = ++pages;
    const channel: SyncChannel = {
      postMessage: (data) => [...ears].forEach(([who, hear]) => who !== me && hear({ data: structuredClone(data) })),
      addEventListener: (_type, fn) => void ears.set(me, fn),
      close: () => void ears.delete(me),
    };
    const store = createNotesStore({
      open: async () => inner,
      memory: () => memoryStorage(),
      channel,
      seed: { labels: [], notes: [] },
      newId: () => `made-${me}`,
      kept: () => take(tab),
    });
    await store.getState().init();
    const close = () => {
      leave(tab, store.getState().keep());
      channel.close();
    };
    return { store, close };
  };
  const colour = async (id: string) => (await inner.read()).notes.find((n) => n.id === id)?.color;
  return { open, colour, storage: inner };
}

const done = async (store: NotesStore, way: 'undo' | 'redo') => {
  const walked = store.getState().walk(way);
  await walked?.stored;
  return walked;
};

describe('undo after a reload', () => {
  it('walks back through the steps made before it, and forward again', async () => {
    const tab = session();
    const { open, colour } = browser([note('n')]);
    const first = await open(tab);
    await first.store.getState().patch('n', { color: 'red' });
    await first.store.getState().patch('n', { color: 'teal' });
    first.close();

    const next = await open(tab);
    expect(tab.size()).toBe(0); // taken, so a copy of this tab finds nothing
    await done(next.store, 'undo');
    expect(await colour('n')).toBe('red');
    next.close();

    const last = await open(tab);
    await done(last.store, 'redo');
    expect(await colour('n')).toBe('teal');
    await done(last.store, 'undo');
    await done(last.store, 'undo');
    expect(await colour('n')).toBe('default');
    expect(last.store.getState().walk('undo')).toBeNull();
  });

  it('brings back a note whose making was undone before the reload', async () => {
    const tab = session();
    const { open, storage } = browser([]);
    const first = await open(tab);
    const id = await first.store.getState().create({ title: 'New', body: { kind: 'text', text: '' } });
    await done(first.store, 'undo');
    first.close();
    const next = await open(tab);
    await done(next.store, 'redo');
    expect((await storage.read()).notes.map((n) => n.id)).toEqual([id]);
  });

  it('leaves alone what another tab changed while the page was away', async () => {
    const tab = session();
    const { open, colour } = browser([note('n')]);
    const mine = await open(tab);
    const other = await open(session());
    await mine.store.getState().patch('n', { color: 'red' });
    await other.store.getState().refresh();
    mine.close();
    await other.store.getState().patch('n', { color: 'teal' });
    await other.store.getState().patch('n', { color: 'red' }); // the value I left, written by the other tab

    const next = await open(tab);
    expect(await done(next.store, 'undo')).toMatchObject({ ran: null });
    expect(await colour('n')).toBe('red');
  });

  it('undoes past a change the other tab has taken back', async () => {
    const tab = session();
    const { open, colour } = browser([note('n')]);
    const mine = await open(tab);
    const other = await open(session());
    await mine.store.getState().patch('n', { color: 'red' });
    await other.store.getState().refresh();
    await other.store.getState().patch('n', { color: 'teal' });
    mine.close();
    const next = await open(tab);
    await done(other.store, 'undo');
    await next.store.getState().refresh();
    await done(next.store, 'undo');
    expect(await colour('n')).toBe('default');
  });

  it('drops the steps of a note deleted for good meanwhile', async () => {
    const tab = session();
    const { open } = browser([note('n'), note('m')]);
    const mine = await open(tab);
    const other = await open(session());
    await mine.store.getState().patch('m', { pinned: true });
    await mine.store.getState().patch('n', { color: 'red' });
    await other.store.getState().refresh();
    mine.close();
    await other.store.getState().deleteForever(['n']);
    const next = await open(tab);
    expect(next.store.getState().history.undo.map((s) => s.op)).toMatchObject([{ id: 'm' }]);
  });

  it('keeps nothing when a change on screen was never stored', async () => {
    const tab = session();
    const inner = memoryStorage({ notes: [note('n')], labels: [] });
    const { open } = browser([], { ...inner, commit: async () => Promise.reject(new Error('full')) });
    const page = await open(tab);
    await page.store.getState().patch('n', { color: 'red' });
    page.close();
    expect(tab.size()).toBe(0);
  });

  it('starts with nothing to undo when what was left cannot be read, or storage is blocked', () => {
    for (const left of ['', '{', 'null', '{"history":{}}', '7']) {
      const tab = session();
      tab.setItem('kembar-undo', left);
      expect(take(tab)).toBeNull();
    }
    const blocked: TabStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('full'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(take(blocked)).toBeNull();
    expect(() => leave(blocked, { history: { undo: [], redo: [] }, marks: {} } as Kept)).not.toThrow();
  });
});
