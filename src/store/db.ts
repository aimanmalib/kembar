// IndexedDB through `idb`. v1 = notes + labels keyed by id; v2 adds the
// operation log (`ops`, auto-increment); v3 writes an `order` into every note
// (M09); v4 adds the pictures (`images`, H11). Upgrades step by version, so an
// older database keeps its notes and labels.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import rules from '../data/rules.json';
import type { Label, Note, NoteStorage, Snapshot, StoredImage } from './model.ts';
import type { LogEntry } from './ops.ts';
import { withOrder } from './order.ts';

export const DB_NAME = 'kembar';
export const DB_VERSION = 4;

interface KembarDB extends DBSchema {
  notes: { key: string; value: Note };
  labels: { key: string; value: Label };
  ops: { key: number; value: LogEntry };
  images: { key: string; value: StoredImage };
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
      if (oldVersion < 4) db.createObjectStore('images', { keyPath: 'id' });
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
      const tx = db.transaction(['notes', 'labels', 'ops', 'images'], 'readwrite');
      const ns = tx.objectStore('notes');
      const ls = tx.objectStore('labels');
      await Promise.all([ns.clear(), ls.clear(), tx.objectStore('ops').clear(), tx.objectStore('images').clear()]);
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
    async putImage(image) {
      await db.put('images', image);
    },
    getImage(id) {
      return db.get('images', id);
    },
    async pruneImages(used, before) {
      const tx = db.transaction('images', 'readwrite');
      let cursor = await tx.store.openCursor();
      while (cursor) {
        if (!used.has(cursor.value.id) && cursor.value.at < before) await cursor.delete();
        cursor = await cursor.continue();
      }
      await tx.done;
    },
  };
}

export async function readLog(db: KembarDb): Promise<LogEntry[]> {
  return db.getAll('ops');
}
