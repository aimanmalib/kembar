// The storage behind `/?case=<name>` (ADR 0068). Each one makes a hard case
// happen on every load. All of them are in memory, so the visitor's own notes
// are not touched.
import type { HardCase } from '../app/dossier.ts';
import rules from '../data/rules.json';
import type { Seed } from '../data/seed.ts';
import { memoryStorage } from './memory.ts';
import type { NoteStorage } from './model.ts';

/** Storage that refuses its first `times` writes, as a full disk does. */
export function refusing(inner: NoteStorage, times: number): NoteStorage {
  let left = times;
  return {
    ...inner,
    async commit(entries, put) {
      if (left > 0) {
        left -= 1;
        throw new DOMException('The first writes are refused here.', 'QuotaExceededError');
      }
      await inner.commit(entries, put);
    },
  };
}

const opening: Record<HardCase, () => Promise<NoteStorage>> = {
  slow: () => new Promise((done) => setTimeout(() => done(memoryStorage()), rules.hardCases.slowMs)),
  empty: async () => memoryStorage(),
  blocked: () => Promise.reject(new Error('Storage is blocked here.')),
  refused: async () => refusing(memoryStorage(), rules.hardCases.refusedWrites),
};

/** What the notes store needs to show `name` with the demo notes. */
export const caseStore = (name: HardCase, demo: Seed) => ({
  open: opening[name],
  channel: null,
  seed: name === 'empty' ? { labels: [], notes: [] } : demo,
});
