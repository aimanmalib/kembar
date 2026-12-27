// The app's single notes store: IndexedDB storage (memory mode when it cannot
// open, C05) and a BroadcastChannel for two-tab sync (W14).
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { webFonts } from '../app/webFonts.ts';
import rules from '../data/rules.json';
import seedJson from '../data/seed.json';
import type { Seed } from '../data/seed.ts';
import { closeKembarDb, idbStorage, openKembarDb } from './db.ts';
import { memoryStorage } from './memory.ts';
import { createNotesStore, type NotesState } from './notesStore.ts';
import { toastStore } from './toast.ts';

function channel() {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(rules.syncChannel);
  } catch {
    return null;
  }
}

export const notesStore = createNotesStore({
  // The font loads while the database opens, so the skeleton covers both.
  open: async () => {
    const [db] = await Promise.all([openKembarDb(), webFonts()]);
    return idbStorage(db);
  },
  memory: () => memoryStorage(),
  channel: channel(),
  seed: seedJson as Seed,
});

// The Undo button of a toast undoes the newest step, so the toast stays only as
// long as its own step is the newest. It goes when another change is made after
// it, and when its step leaves the history (undone by key, or its note deleted
// for good, maybe in another tab): the button would undo a different change.
const newest = () => notesStore.getState().history.undo.at(-1);
let own: { toast: number; step: ReturnType<typeof newest> } | null = null;
toastStore.subscribe(({ toast }, { toast: before }) => {
  if (!toast?.undo || toast === before) return;
  // A change and its toast are made in one go, in either order; both are there once that code has run.
  queueMicrotask(() => {
    own = { toast: toast.id, step: newest() };
  });
});
notesStore.subscribe(() => {
  const { toast, hide } = toastStore.getState();
  if (toast?.undo && own?.toast === toast.id && own.step !== newest()) hide();
});

// Back/forward cache: a hidden page must not keep the database open (it can
// stall the next page's transactions in WebKit); a restored page reloads.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', closeKembarDb);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
}

let started = false;

/** Starts loading once (StrictMode runs effects twice). */
export function useNotesInit() {
  useEffect(() => {
    if (started) return;
    started = true;
    void notesStore.getState().init();
  }, []);
}

export function useNotes<T>(select: (s: NotesState) => T): T {
  return useStore(notesStore, select);
}

export const actions = () => notesStore.getState();
