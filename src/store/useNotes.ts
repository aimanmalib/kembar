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

// The Undo button of a toast undoes the newest step. When that step has left
// the history (its note was deleted for good, maybe in another tab), the button
// would undo an older change, so the toast goes too.
notesStore.subscribe(({ history: { undo } }, { history: { undo: before } }) => {
  if (undo.length < before.length && toastStore.getState().toast?.undo) toastStore.getState().hide();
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
