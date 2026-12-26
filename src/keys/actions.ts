// M07: what each global shortcut does. The page is read from the DOM (cards in
// order, the composer and header buttons by test id) so the shortcuts drive the
// same controls a pointer would. Editor shortcuts live in NoteEditor.tsx.
import { createStore } from 'zustand/vanilla';
import type { Note } from '../store/model.ts';
import { actions } from '../store/useNotes.ts';
import { opName } from '../store/opName.ts';
import { touched } from '../store/ops.ts';
import { selection } from '../store/selection.ts';
import { toastStore } from '../store/toast.ts';
import ui from '../data/ui.json';
import { archiveNotes, onSelection, outOfTrash, pinNotes, selectedNotes, trashNotes } from '../notes/noteActions.ts';

/** Whether the shortcut help dialog is open (the "?" key or the settings menu). */
export const helpStore = createStore<{ open: boolean; set(open: boolean): void }>()((set) => ({
  open: false,
  set: (open) => set({ open }),
}));

const CARD = '[data-testid="note-card"]';

function cards(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`#app ${CARD}`)];
}

function focusedCard(): HTMLElement | null {
  const el = document.activeElement;
  return el instanceof Element ? el.closest<HTMLElement>(`#app ${CARD}`) : null;
}

function focusedNote(): Note | null {
  const id = focusedCard()?.dataset.noteId;
  return actions().snapshot?.notes.find((n) => n.id === id && n.trashedAt === null) ?? null;
}

function step(by: 1 | -1): boolean {
  const all = cards();
  if (all.length === 0) return false;
  const at = all.indexOf(focusedCard() as HTMLElement);
  const next = at < 0 ? all[by > 0 ? 0 : all.length - 1] : all[Math.min(all.length - 1, Math.max(0, at + by))];
  next?.focus();
  next?.scrollIntoView({ block: 'nearest' });
  return true;
}

/**
 * M09 keyboard alternative to dragging: Shift+J / Shift+K move the focused
 * note one place within its own section (Pinned or Others); focus stays on it.
 */
function moveFocused(by: 1 | -1): boolean {
  const card = focusedCard();
  const id = card?.dataset.noteId;
  const section = card?.parentElement?.closest<HTMLElement>('[data-mode]');
  if (!id || !section || card.dataset.trashed === 'true') return false;
  const ids = [...section.querySelectorAll<HTMLElement>(CARD)].map((c) => c.dataset.noteId ?? '');
  const to = ids.indexOf(id) + by;
  if (to < 0 || to >= ids.length) return true; // already at the end: nothing to do, but the key is ours
  void actions().move(ids, id, to);
  // React may re-insert the card to its new place, which drops focus.
  requestAnimationFrame(() => {
    const again = document.querySelector<HTMLElement>(`#app ${CARD}[data-note-id="${CSS.escape(id)}"]`);
    if (again && document.activeElement !== again) again.focus();
    again?.scrollIntoView({ block: 'nearest' });
  });
  return true;
}

function press(testId: string): boolean {
  const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el || el.getAttribute('aria-disabled') === 'true') return false;
  el.click();
  return true;
}

/**
 * Act on the selected notes when there are any, as the selection bar does, or
 * else on the focused note. Focus stays on the grid for the next key.
 */
function onNotes(name: keyof typeof onSelection, one: (notes: Note[]) => unknown): boolean {
  const all = cards();
  const at = all.indexOf(focusedCard() as HTMLElement);
  const picked = selectedNotes();
  if (picked.length > 0) {
    // An open picker of the selection bar keeps its keys, and Trash has none of these actions.
    if (document.querySelector('[data-radix-popper-content-wrapper]') || outOfTrash(picked).length === 0) return false;
    onSelection[name]();
  } else {
    const note = focusedNote();
    if (!note) return false;
    void one([note]);
  }
  if (at < 0) return true;
  // Pinning moves a card to the other section and archive or Trash remove it:
  // focus follows the note, or else the nearest card that is left, next ones first.
  const near = [...all.slice(at), ...all.slice(0, at).reverse()].map((c) => c.dataset.noteId);
  requestAnimationFrame(() => {
    if (focusedCard()) return;
    const now = new Map(cards().map((c) => [c.dataset.noteId, c]));
    now.get(near.find((id) => now.has(id)))?.focus();
  });
  return true;
}

/**
 * Undo or redo the last change made in this tab, and say what it was: the note
 * may be in another view. The key is ours even with nothing to undo; the
 * browser would otherwise undo typing in a field that no longer has the focus.
 */
function walkHistory(way: 'undo' | 'redo'): boolean {
  const words = ui.history;
  // No Undo button here: the button always undoes the newest step, which is now a different one.
  const say = (text: string) => toastStore.getState().show(text, false);
  const op = actions().history[way].at(-1);
  if (!op) {
    say(way === 'undo' ? words.nothingToUndo : words.nothingToRedo);
    return true;
  }
  const el = document.activeElement;
  const at = cards().indexOf(focusedCard() as HTMLElement);
  const free = at >= 0 || el === null || el === document.body;
  void actions()[way]();
  say((way === 'undo' ? words.undone : words.redone).replace('{what}', words.names[opName(op)]));
  // Focus goes to the note that changed, or else stays where it was in the grid.
  requestAnimationFrame(() => {
    if (!free) return;
    const { put } = touched(op);
    const now = cards();
    const changed = now.find((c) => put.has(c.dataset.noteId ?? ''));
    const next = changed ?? (at >= 0 && !focusedCard() ? now[Math.min(at, now.length - 1)] : undefined);
    if (next && next !== document.activeElement) next.focus();
    next?.scrollIntoView({ block: 'nearest' });
  });
  return true;
}

/** Shortcut id → handler; returns false when it does not apply here. */
export const GLOBAL: Record<string, () => boolean> = {
  'note-next': () => step(1),
  'note-prev': () => step(-1),
  'note-move-next': () => moveFocused(1),
  'note-move-prev': () => moveFocused(-1),
  'compose-note': () => press('composer-open'),
  'compose-list': () => press('composer-new-list'),
  search: () => {
    const input = document.querySelector<HTMLInputElement>('[data-testid="search-input"]');
    if (input) {
      input.focus();
      return true;
    }
    return press('search-open');
  },
  'select-all': () => {
    const ids = cards()
      .map((c) => c.dataset.noteId)
      .filter((id): id is string => id !== undefined);
    if (ids.length === 0) return false;
    selection().set(ids);
    return true;
  },
  help: () => {
    helpStore.getState().set(true);
    return true;
  },
  archive: () => onNotes('archive', archiveNotes),
  trash: () => onNotes('trash', trashNotes),
  pin: () => onNotes('pin', pinNotes),
  select: () => {
    const id = focusedCard()?.dataset.noteId;
    if (!id) return false;
    selection().toggle(id);
    return true;
  },
  'toggle-view': () => press('layout-toggle'),
  undo: () => walkHistory('undo'),
  redo: () => walkHistory('redo'),
};

/** Shortcuts handled inside a component rather than globally. */
export const LOCAL = ['open', 'finish-editing', 'toggle-checkboxes', 'item-next', 'item-prev', 'item-move-next', 'item-move-prev', 'indent', 'dedent'] as const;

export const BUILT = new Set<string>([...Object.keys(GLOBAL), ...LOCAL]);
