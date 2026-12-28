// IndexedDB through `idb`. v1 = notes + labels keyed by id; v2 adds the
// operation log (`ops`, auto-increment); v3 writes an `order` into every note
// (M09); v4 adds the pictures (`images`, H11). Upgrades step by version, so an
// older database keeps its notes and labels.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { side } from '../app/dossier.ts';
import rules from '../data/rules.json';
import type { Label, Note, NoteStorage, Snapshot, StoredImage } from './model.ts';
import { onStored } from './onStored.ts';
import { apply, touched, type LogEntry } from './ops.ts';
import { withOrder } from './order.ts';

export const DB_NAME = 'kembar';
/** The test database the two copies on /two-tabs share (ADR 0064). */
export const TRY_DB_NAME = DB_NAME + rules.twoTabs.suffix;
export const DB_VERSION = 4;

interface KembarDB extends DBSchema {
  notes: { key: string; value: Note };
  labels: { key: string; value: Label };
  ops: { key: number; value: LogEntry };
  images: { key: string; value: StoredImage };
}

export type KembarDb = IDBPDatabase<KembarDB>;

/** Opens a database with this schema; `yieldTo` runs when another tab needs it closed. */
export function connect(name: string, yieldTo?: () => void): Promise<KembarDb> {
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
    blocking: yieldTo,
  });
}

/** The visitor's own database, or the test one in a copy on /two-tabs: the one connection the app keeps open. */
export async function openKembarDb(): Promise<KembarDb> {
  // Another tab is upgrading: let it, rather than holding it blocked.
  const db = await connect(side ? TRY_DB_NAME : DB_NAME, closeKembarDb);
  dbRef.current = db;
  return db;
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
    async commit(entries, put = []) {
      const tx = db.transaction(['notes', 'labels', 'ops'], 'readwrite');
      // A refused transaction rejects every request in it as well as `done`:
      // the first rejection is reported, the rest must not surface as unhandled.
      const heard = <T>(p: Promise<T>): Promise<T> => {
        p.catch(() => undefined);
        return p;
      };
      const done = heard(tx.done);
      try {
        const ns = tx.objectStore('notes');
        const ls = tx.objectStore('labels');
        const log = tx.objectStore('ops');
        const writes: Promise<unknown>[] = [];
        for (const n of put) writes.push(heard(ns.put(n)));
        // Read and write in this one transaction: the browser lets no other tab
        // write in between, so each change lands on top of the last one.
        const ids = new Set(entries.flatMap(({ op }) => [...touched(op).put, ...touched(op).del]));
        const [found, labels] = await Promise.all([Promise.all([...ids].map((id) => heard(ns.get(id)))), heard(ls.getAll())]);
        let now: Snapshot = { notes: found.filter((n) => n !== undefined).map(withOrder), labels };
        for (const { at, op } of entries) {
          const ran = onStored(op, now);
          if (!ran) continue;
          now = apply(now, ran);
          writes.push(heard(log.add({ at, op: ran })));
        }
        for (const n of now.notes) writes.push(heard(ns.put(n)));
        const left = new Set(now.notes.map((n) => n.id));
        for (const id of ids) if (!left.has(id)) writes.push(heard(ns.delete(id)));
        if (now.labels !== labels) {
          writes.push(heard(ls.clear()));
          for (const l of now.labels) writes.push(heard(ls.put(l)));
        }
        // Keep the log bounded: drop the oldest entries beyond the limit.
        const count = await log.count();
        if (count > logLimit) {
          let cursor = await log.openCursor();
          for (let extra = count - logLimit; cursor && extra > 0; extra--) {
            writes.push(heard(cursor.delete()));
            cursor = await cursor.continue();
          }
        }
        await Promise.all(writes);
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // Already aborted by the browser.
        }
        throw error;
      }
      await done;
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
