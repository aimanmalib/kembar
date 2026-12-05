// Stored record shapes (IndexedDB v1). P1c adds the operation log and
// migrations on top; these fields are the ones the seed already needs.
export type ListItem = { id: string; text: string; checked: boolean };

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
