// W04 pin, W08 archive, W09 Trash: one place for what they do to one note or to
// many, so the card, the editor, the selection bar and the shortcuts agree on
// the change, the toast and the single undo step (ADR 0051).
import ui from '../data/ui.json';
import type { Note } from '../store/model.ts';
import { selection } from '../store/selection.ts';
import { toastStore } from '../store/toast.ts';
import { actions } from '../store/useNotes.ts';

const idsOf = (notes: Note[]) => notes.map((n) => n.id);

/** Notes these actions apply to: another tab may have moved a selected note to Trash. */
export const outOfTrash = (notes: Note[]) => notes.filter((n) => n.trashedAt === null);

/** Toast text for one or many notes: "Note archived" / "3 notes archived". */
export const toastFor = (n: number, one: string, many: string) =>
  toastStore.getState().show(n === 1 ? one : many.replace('{n}', String(n)));

/** Archives the notes, or unarchives them when all of them are archived. */
export async function archiveNotes(given: Note[]): Promise<void> {
  const notes = outOfTrash(given);
  if (notes.length === 0) return;
  const back = notes.every((n) => n.archived);
  if (back) toastFor(notes.length, ui.toast.unarchived, ui.toast.unarchivedMany);
  else toastFor(notes.length, ui.toast.archived, ui.toast.archivedMany);
  await actions().patchMany(idsOf(notes), { archived: !back, pinned: false });
}

export async function trashNotes(given: Note[]): Promise<void> {
  const notes = outOfTrash(given);
  if (notes.length === 0) return;
  toastFor(notes.length, ui.toast.trashed, ui.toast.trashedMany);
  await actions().trashMany(idsOf(notes));
}

/** Pins every note when any is unpinned, otherwise unpins them all. */
export async function pinNotes(given: Note[]): Promise<void> {
  await actions().togglePinMany(idsOf(outOfTrash(given)));
}

/** The notes with these ids, in that order; an id that is gone is left out. */
export const notesWith = (ids: string[], all: Note[] | undefined): Note[] =>
  ids.map((id) => all?.find((n) => n.id === id)).filter((n): n is Note => n !== undefined);

export const selectedNotes = () => notesWith(selection().ids, actions().snapshot?.notes);

/** Archive and Trash take the notes out of the view, so the selection ends; a pin keeps it. */
export const onSelection = {
  archive: () => {
    void archiveNotes(selectedNotes());
    selection().clear();
  },
  trash: () => {
    void trashNotes(selectedNotes());
    selection().clear();
  },
  pin: () => void pinNotes(selectedNotes()),
};
