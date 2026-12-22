// Pure op builders for P1d part 2: bulk changes to selected notes (W11), Make a
// copy and show / hide checkboxes (W15). Each returns the Op to dispatch, or
// null when nothing changes, so one bulk action is one undo step.
import type { ListItem, Note, NoteBody } from './model.ts';
import { updateOp, type NotePatch, type Op } from './ops.ts';

/** One batch of updates; null when no note changes. */
export function patchManyOp(notes: Note[], patch: (n: Note) => NotePatch): Op | null {
  const ops = notes.map((n) => updateOp(n, patch(n))).filter((o): o is Op => o !== null);
  if (ops.length === 0) return null;
  return ops.length === 1 ? ops[0]! : { type: 'batch', ops };
}

/** Pin all when any selected note is unpinned, otherwise unpin all. */
export function pinTarget(notes: Note[]): boolean {
  return notes.some((n) => !n.pinned);
}

/** Whether every, some ('mixed') or none of the notes carry the label. */
export function labelState(notes: Note[], labelId: string): boolean | 'mixed' {
  const on = notes.filter((n) => n.labelIds.includes(labelId)).length;
  return on === 0 ? false : on === notes.length || 'mixed';
}

/** Adds the label to every note that lacks it; when none lacks it, removes it from all. */
export function toggleLabelManyOp(notes: Note[], labelId: string): Op | null {
  const off = labelState(notes, labelId) === true;
  return patchManyOp(notes, (n) => {
    const rest = n.labelIds.filter((x) => x !== labelId);
    return { labelIds: off ? rest : n.labelIds.includes(labelId) ? n.labelIds : [...rest, labelId] };
  });
}

/**
 * A copy of `note`: same title, body, colour and labels; new ids for the note
 * and its list items; not pinned, no reminder, in Notes (not archived).
 */
export function copyNote(note: Note, id: string, at: string, itemId: () => string, order: number): Note {
  const body: NoteBody =
    note.body.kind === 'list' ? { kind: 'list', items: note.body.items.map((i) => ({ ...i, id: itemId() })) } : { ...note.body };
  return {
    ...note,
    id,
    body,
    labelIds: [...note.labelIds],
    pinned: false,
    archived: false,
    trashedAt: null,
    reminder: null,
    repeat: undefined,
    order,
    createdAt: at,
    updatedAt: at,
  };
}

/** Show checkboxes: each non-empty line of text becomes an unchecked item. */
export function textToList(text: string, itemId: () => string): ListItem[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ id: itemId(), text: line, checked: false }));
}

/** Hide checkboxes: one line per item, in list order (ticks are dropped). */
export function listToText(items: ListItem[]): string {
  return items
    .map((i) => i.text)
    .filter((t) => t.trim())
    .join('\n');
}

/** The body after showing (`list`) or hiding (`text`) checkboxes; null when it already has that kind. */
export function toggledBody(body: NoteBody, to: NoteBody['kind'], itemId: () => string): NoteBody | null {
  if (body.kind === to) return null;
  return body.kind === 'text' ? { kind: 'list', items: textToList(body.text, itemId) } : { kind: 'text', text: listToText(body.items) };
}
