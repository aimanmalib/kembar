// Undo or redo one step and say what came of it, for the keys and for the Undo
// button of a toast (ADR 0041, ADR 0052).
import ui from '../data/ui.json';
import type { Walked } from './notesStore.ts';
import { opName } from './opName.ts';
import { toastStore } from './toast.ts';
import { actions } from './useNotes.ts';

const words = ui.history;
const WORDS = {
  undo: { done: words.undone, kept: words.undoneKept, overtaken: words.undoOvertaken, none: words.nothingToUndo },
  redo: { done: words.redone, kept: words.redoneKept, overtaken: words.redoOvertaken, none: words.nothingToRedo },
};

/** The sentence for a walked step (null: there was none). */
export function historyText(way: 'undo' | 'redo', walked: Walked | null): string {
  const say = WORDS[way];
  if (!walked) return say.none;
  if (!walked.ran) return say.overtaken;
  return (walked.kept ? say.kept : say.done).replace('{what}', words.names[opName(walked.step)]);
}

/** `quiet`: speak only when another tab's change got in the way; the button already said what it does. */
export function walkHistory(way: 'undo' | 'redo', quiet = false): Walked | null {
  const walked = actions().walk(way);
  // No Undo button here: the button always undoes the newest step, which is now a different one.
  if (!quiet || !walked?.ran || walked.kept) toastStore.getState().show(historyText(way, walked), false);
  return walked;
}
