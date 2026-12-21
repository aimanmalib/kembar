import type { LogEntry } from './ops.ts';

// Stored record shapes. IndexedDB v1 holds notes and labels; v2 adds the
// operation log; v3 gives every note an `order` (see db.ts for the migrations).
/** `indented` (one level, H08) is optional, so records written before it read as flat. */
export type ListItem = { id: string; text: string; checked: boolean; indented?: true };

export type NoteBody = { kind: 'text'; text: string } | { kind: 'list'; items: ListItem[] };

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
  reminder: string | null;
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
  /** Writes `put` notes, removes `del` ids, replaces the labels when given and appends `entry` to the log, in one transaction. */
  commit(entry: LogEntry, put: Note[], del: string[], labels?: Label[]): Promise<void>;
}
