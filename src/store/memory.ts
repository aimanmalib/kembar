// In-memory storage: memory mode when IndexedDB is unavailable (C05), and the
// unit tests' stand-in. Same contract as the IndexedDB storage.
import type { Note, NoteStorage, Snapshot, StoredImage } from './model.ts';
import type { LogEntry } from './ops.ts';

export function memoryStorage(initial: Snapshot = { notes: [], labels: [] }): NoteStorage & { log: LogEntry[] } {
  let notes = new Map<string, Note>(initial.notes.map((n) => [n.id, n]));
  let labels = [...initial.labels];
  const log: LogEntry[] = [];
  const images = new Map<string, StoredImage>();
  return {
    log,
    async isEmpty() {
      return notes.size === 0 && labels.length === 0;
    },
    async read() {
      return { notes: [...notes.values()], labels: [...labels] };
    },
    async replaceAll(data) {
      notes = new Map(data.notes.map((n) => [n.id, n]));
      labels = [...data.labels];
      log.length = 0;
      images.clear();
    },
    async commit(entries, put, del, next) {
      for (const n of put) notes.set(n.id, n);
      if (next) labels = [...next];
      for (const id of del) notes.delete(id);
      log.push(...entries);
    },
    async putImage(image) {
      images.set(image.id, image);
    },
    async getImage(id) {
      return images.get(id);
    },
    async pruneImages(used, before) {
      for (const [id, image] of images) if (!used.has(id) && image.at < before) images.delete(id);
    },
  };
}
