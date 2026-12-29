// Pictures on notes (H11). A note holds only { id, width, height }; the bytes
// live in their own storage record, so the notes, the operation log and undo
// stay small. Records never change once written, so copies can share them.
import type { NoteImage, NoteStorage, Snapshot, StoredImage } from './model.ts';

/** What a decoded picture gives the store: bytes, type and the size it is shown at. */
export type Picture = Omit<StoredImage, 'id' | 'at'>;

/** The size of a w × h picture scaled down (never up) so its longer side is at most `maxEdge`. */
export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Ids of every picture some note shows. */
export function usedImages(snapshot: Snapshot): Set<string> {
  return new Set(snapshot.notes.flatMap((n) => (n.images ?? []).map((i) => i.id)));
}

/** `images` plus `added`, up to `max`; undefined when there are none, so a note without pictures reads as before. */
export function withImages(images: NoteImage[] | undefined, added: NoteImage[], max: number): NoteImage[] | undefined {
  const all = [...(images ?? []), ...added].slice(0, max);
  return all.length ? all : undefined;
}

export function withoutImage(images: NoteImage[] | undefined, id: string): NoteImage[] | undefined {
  const rest = (images ?? []).filter((i) => i.id !== id);
  return rest.length ? rest : undefined;
}

/** Object URLs for stored pictures, one per picture for the life of the page. */
export function imageUrls(storage: () => NoteStorage | null) {
  const urls = new Map<string, string>();
  return {
    async get(id: string): Promise<string | null> {
      if (id.startsWith('/')) return id;
      const known = urls.get(id);
      if (known) return known;
      const record = await storage()?.getImage(id);
      if (!record) return null;
      const raced = urls.get(id); // two cards may ask for the same picture at once
      if (raced) return raced;
      const url = URL.createObjectURL(new Blob([record.bytes], { type: record.type }));
      urls.set(id, url);
      return url;
    },
    clear() {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    },
  };
}
