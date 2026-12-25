// Writes, reads and deletes in a temporary database with the app's own schema
// and storage code. The visitor's database is never opened here.
import { deleteDB } from 'idb';
import { connect, idbStorage } from '../store/db.ts';
import type { Snapshot } from '../store/model.ts';
import { apply, updateOp, type Op } from '../store/ops.ts';
import { canonical, type Outcome } from './checks.ts';

/** Two tabs may run the checks at once: they take turns where the browser has locks. */
const alone = <T>(name: string, run: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request(name, run) as Promise<T>) : run();

export function storageCheck(name: string, start: Snapshot): Promise<Outcome> {
  return alone(name, async () => {
    // Left over from a run that was closed half-way.
    await deleteDB(name);
    const db = await connect(name);
    try {
      const store = idbStorage(db);
      const same = async (want: Snapshot) => canonical(await store.read()) === canonical(want);
      const failed = (step: string): Outcome => ({ ok: false, key: 'storageFailed', values: { step } });
      const note = start.notes[0];
      if (!note) return failed('write');

      await store.replaceAll(start);
      if (!(await same(start))) return failed('write');

      const edit = updateOp(note, { title: `${note.title} (checked)`, pinned: !note.pinned }) as Op;
      const edited = apply(start, edit);
      const after = edited.notes.find((n) => n.id === note.id);
      await store.commit([{ at: note.updatedAt, op: edit }], after ? [after] : [], []);
      if (!(await same(edited))) return failed('edit');

      const gone: Op = { type: 'delete', note };
      await store.commit([{ at: note.updatedAt, op: gone }], [], [note.id]);
      if (!(await same(apply(edited, gone)))) return failed('delete');
      return { ok: true, key: 'storagePassed', values: { notes: start.notes.length } };
    } finally {
      db.close();
      await deleteDB(name);
    }
  });
}
