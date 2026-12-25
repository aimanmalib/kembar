// Which notes each view shows (routes from H06: home, reminders, archive,
// trash, label/<name>). Pure: the router passes the view, the store the notes.
import type { Label, Note } from '../store/model.ts';
import { byPosition } from '../store/order.ts';
import { search, type Query } from './search.ts';

export type View =
  | { kind: 'notes' }
  | { kind: 'reminders' }
  | { kind: 'archive' }
  | { kind: 'trash' }
  | { kind: 'label'; name: string }
  | { kind: 'search'; query: Query };

/** Address of a label's view. */
export const labelPath = (name: string) => `/label/${encodeURIComponent(name)}`;

export type Sections = { pinned: Note[]; others: Note[] };

const live = (n: Note) => n.trashedAt === null;


export function notesFor(view: View, notes: Note[], labels: Label[]): Note[] {
  // Storage returns notes in key order, so the display order is decided here.
  return pick(view, notes, labels).sort(byPosition);
}

function pick(view: View, notes: Note[], labels: Label[]): Note[] {
  switch (view.kind) {
    case 'notes':
      return notes.filter((n) => live(n) && !n.archived);
    case 'reminders':
      return notes.filter((n) => live(n) && n.reminder !== null);
    case 'archive':
      return notes.filter((n) => live(n) && n.archived);
    case 'trash':
      return notes.filter((n) => !live(n));
    case 'label': {
      const id = labels.find((l) => l.name === view.name)?.id;
      return id ? notes.filter((n) => live(n) && n.labelIds.includes(id)) : [];
    }
    case 'search':
      return search(notes, labels, view.query);
  }
}

/** Notes and label views split pinned notes out; archive, trash, reminders and search results do not. */
export function sectionsFor(view: View, shown: Note[]): Sections {
  if (view.kind !== 'notes' && view.kind !== 'label') return { pinned: [], others: shown };
  return {
    pinned: shown.filter((n) => n.pinned),
    others: shown.filter((n) => !n.pinned),
  };
}
