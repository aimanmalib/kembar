// Two stores over one storage, joined as two tabs are.
import { expect } from 'vitest';
import { memoryStorage } from '../../src/store/memory.ts';
import type { Label, Note, Snapshot } from '../../src/store/model.ts';
import { createNotesStore, type NotesStore, type SyncChannel } from '../../src/store/notesStore.ts';

/** The clock of the second tab; the first is an hour behind. */
export const LATER = '2026-02-01T11:00:00.000Z';

export async function twoTabs(notes: Note[], labels: Label[] = []) {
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
  return { a, b, settled, storage };
}
