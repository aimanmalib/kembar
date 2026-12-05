// IndexedDB v1 through `idb`. P1c extends the schema (operation log) with a
// versioned upgrade; v1 keeps notes and labels keyed by id.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Label, Note, SeedTarget, Snapshot } from './model.ts';

export const DB_NAME = 'kembar';
export const DB_VERSION = 1;

interface KembarDB extends DBSchema {
  notes: { key: string; value: Note };
  labels: { key: string; value: Label };
}

export function openKembarDb(): Promise<IDBPDatabase<KembarDB>> {
  return openDB<KembarDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('notes', { keyPath: 'id' });
        db.createObjectStore('labels', { keyPath: 'id' });
      }
    },
  });
}

export function idbTarget(db: IDBPDatabase<KembarDB>): SeedTarget {
  return {
    async isEmpty() {
      const [n, l] = await Promise.all([db.count('notes'), db.count('labels')]);
      return n === 0 && l === 0;
    },
    async read(): Promise<Snapshot> {
      const [notes, labels] = await Promise.all([db.getAll('notes'), db.getAll('labels')]);
      return { notes, labels };
    },
    async replaceAll({ notes, labels }) {
      const tx = db.transaction(['notes', 'labels'], 'readwrite');
      const ns = tx.objectStore('notes');
      const ls = tx.objectStore('labels');
      await Promise.all([ns.clear(), ls.clear()]);
      await Promise.all([...notes.map((n) => ns.put(n)), ...labels.map((l) => ls.put(l))]);
      await tx.done;
    },
  };
}
