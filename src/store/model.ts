import type { LogEntry } from './ops.ts';

// Stored record shapes. IndexedDB v1 holds notes and labels; v2 adds the
// operation log; v3 gives every note an `order` (see db.ts for the migrations).
/** `indented` (one level, H08) is optional, so records written before it read as flat. */
export type ListItem = { id: string; text: string; checked: boolean; indented?: true };

export type NoteBody = { kind: 'text'; text: string } | { kind: 'list'; items: ListItem[] };

/** A picture on a note; its bytes are the StoredImage with the same id. An id that starts with `/` is a file of this site. */
export type NoteImage = { id: string; width: number; height: number; alt?: string | undefined };

/** Bytes are an ArrayBuffer, not a Blob: WebKit private windows cannot store Blobs. */
export type StoredImage = NoteImage & { type: string; bytes: ArrayBuffer; at: string };

/** How often a reminder comes back; the steps and labels are in reminders.json. */
export type Repeat = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** A reminder as the picker and the chip pass it around; `at` is its first time (ISO). */
export type Reminder = { at: string; repeat?: Repeat | undefined };

export type Note = {
  id: string;
  title: string;
  body: NoteBody;
  pinned: boolean;
  archived: boolean;
  trashedAt: string | null;
  /** Colour name; the swatch values live in tokens.css, not here. */
  color: string;
  labelIds: string[];
  /** Optional, so records written before pictures existed read as having none. */
  images?: NoteImage[] | undefined;
  reminder: string | null;
  /** Optional, so reminders written before it existed read as happening once. */
  repeat?: Repeat | undefined;
  /** Position (M09): higher shows first; see order.ts. */
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type Label = { id: string; name: string };

export type Snapshot = { notes: Note[]; labels: Label[] };

/** What the seeding logic needs from storage; IndexedDB in the app, a Map in tests. */
export interface SeedTarget {
  isEmpty(): Promise<boolean>;
  read(): Promise<Snapshot>;
  replaceAll(data: Snapshot): Promise<void>;
}

/** Full storage used by the store: seeding plus committing one logged operation. */
export interface NoteStorage extends SeedTarget {
  /**
   * Runs each entry's operation on what is stored by then, which another tab may
   * have changed, and logs the part that ran (onStored.ts). `put` holds whole
   * notes to write as they are, with no operation. All of it or, on a rejection, none.
   */
  commit(entries: LogEntry[], put?: Note[]): Promise<void>;
  putImage(image: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | undefined>;
  /** Drops pictures stored before `before` (ISO) that are not in `used`. */
  pruneImages(used: Set<string>, before: string): Promise<void>;
}
