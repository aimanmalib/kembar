// IndexedDB through `idb`. v1 = notes + labels keyed by id; v2 adds the
// operation log (`ops`, auto-increment); v3 writes an `order` into every note
// (M09). Upgrades step by version, so a v1 or v2 database keeps its notes and
// labels when it opens as v3.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import rules from '../data/rules.json';
import type { Label, Note, NoteStorage, Snapshot } from './model.ts';
import type { LogEntry } from './ops.ts';
import { withOrder } from './order.ts';

export const DB_NAME = 'kembar';
export const DB_VERSION = 3;

interface KembarDB extends DBSchema {
  notes: { key: string; value: Note };
  labels: { key: string; value: Label };
  ops: { key: number; value: LogEntry };
}

export type KembarDb = IDBPDatabase<KembarDB>;

export function openKembarDb(name = DB_NAME, onBlocked?: () => void): Promise<KembarDb> {
  return openDB<KembarDB>(name, DB_VERSION, {
    async upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        db.createObjectStore('notes', { keyPath: 'id' });
        db.createObjectStore('labels', { keyPath: 'id' });
      }
      if (oldVersion < 2) db.createObjectStore('ops', { autoIncrement: true });
      if (oldVersion >= 1 && oldVersion < 3) {
        // Older notes take their creation time as order: the grid looks the same.
        let cursor = await tx.objectStore('notes').openCursor();
        while (cursor) {
          if (typeof cursor.value.order !== 'number') await cursor.update(withOrder(cursor.value));
          cursor = await cursor.continue();
        }
      }
    },
    blocked: onBlocked,
    // Another tab is upgrading: let it, rather than holding it blocked.
    blocking: closeKembarDb,
  }).then((db) => {
    dbRef.current = db;
    return db;
  });
}

const dbRef: { current: KembarDb | null } = { current: null };

/** Closes the open connection (page hidden or another tab upgrading). */
export function closeKembarDb(): void {
  dbRef.current?.close();
  dbRef.current = null;
}

export function idbStorage(db: KembarDb, logLimit: number = rules.logLimit): NoteStorage {
  return {
    async isEmpty() {
      const [n, l] = await Promise.all([db.count('notes'), db.count('labels')]);
      return n === 0 && l === 0;
    },
    async read(): Promise<Snapshot> {
      const [notes, labels] = await Promise.all([db.getAll('notes'), db.getAll('labels')]);
      // A record put by an older tab (still on v2 code) may have no order yet.
      return { notes: notes.map(withOrder), labels };
    },
    async replaceAll({ notes, labels }) {
      const tx = db.transaction(['notes', 'labels', 'ops'], 'readwrite');
      const ns = tx.objectStore('notes');
      const ls = tx.objectStore('labels');
      await Promise.all([ns.clear(), ls.clear(), tx.objectStore('ops').clear()]);
      await Promise.all([...notes.map((n) => ns.put(n)), ...labels.map((l) => ls.put(l))]);
      await tx.done;
    },
    async commit(entry, put, del, labels) {
      const tx = db.transaction(['notes', 'labels', 'ops'], 'readwrite');
      const ns = tx.objectStore('notes');
      const log = tx.objectStore('ops');
      const writes: Promise<unknown>[] = [...put.map((n) => ns.put(n)), ...del.map((id) => ns.delete(id)), log.add(entry)];
      if (labels) {
        const ls = tx.objectStore('labels');
        await ls.clear();
        writes.push(...labels.map((l) => ls.put(l)));
      }
      // Keep the log bounded: drop the oldest entries beyond the limit.
      const count = await log.count();
      if (count >= logLimit) {
        let cursor = await log.openCursor();
        for (let extra = count - logLimit + 1; cursor && extra > 0; extra--) {
          writes.push(cursor.delete());
          cursor = await cursor.continue();
        }
      }
      await Promise.all(writes);
      await tx.done;
    },
  };
}

export async function readLog(db: KembarDb): Promise<LogEntry[]> {
  return db.getAll('ops');
}
