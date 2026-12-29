// The app's single notes store: IndexedDB storage (memory mode when it cannot
// open, C05) and a BroadcastChannel for two-tab sync (W14). `/?dossier` has
// its own notes, in memory only (ADR 0061), and so has each hard case (ADR
// 0068). The two copies on /two-tabs share a database and a channel that
// nothing else uses (ADR 0064).
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { hardCase, inDossier, side } from '../app/dossier.ts';
import { webFonts } from '../app/webFonts.ts';
import dossierJson from '../data/dossier.json';
import rules from '../data/rules.json';
import seedJson from '../data/seed.json';
import type { Seed } from '../data/seed.ts';
import { closeKembarDb, idbStorage, openKembarDb } from './db.ts';
import { caseStore } from './hardCases.ts';
import { leave, take } from './kept.ts';
import { memoryStorage } from './memory.ts';
import { createNotesStore, type NotesState } from './notesStore.ts';
import { toastStore } from './toast.ts';

/** The channel of the two copies on /two-tabs. */
export const TRY_CHANNEL = rules.syncChannel + rules.twoTabs.suffix;

function channel() {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(side ? TRY_CHANNEL : rules.syncChannel);
  } catch {
    return null;
  }
}

/** Only the visitor's own notes wait out a reload, so only their undo history does. */
const keeps = typeof window !== 'undefined' && !hardCase && !inDossier && !side;

/** Reading the property itself throws where the browser blocks storage. */
function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const kept = () => {
  const tab = keeps ? tabStorage() : null;
  return tab && take(tab);
};

const demo = () => ({
  // The font loads while the database opens, so the skeleton covers both.
  open: async () => {
    const [db] = await Promise.all([openKembarDb(), webFonts()]);
    return idbStorage(db);
  },
  channel: channel(),
  seed: seedJson as Seed,
  kept,
});

/** The dossier never opens the visitor's database and tells no other tab: a reload brings its notes back. */
const dossier = () => ({
  open: async () => {
    await webFonts();
    return memoryStorage();
  },
  channel: null,
  seed: dossierJson as Seed,
});

const deps = () => (hardCase ? caseStore(hardCase, seedJson as Seed) : inDossier ? dossier() : demo());

export const notesStore = createNotesStore({ ...deps(), memory: () => memoryStorage() });

// The Undo button of a toast undoes the newest step, so the toast stays only as
// long as its own step is the newest. It goes when another change is made after
// it, and when its step leaves the history (undone by key, or its note deleted
// for good, maybe in another tab): the button would undo a different change.
const newest = () => notesStore.getState().history.undo.at(-1)?.id;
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
  window.addEventListener('pagehide', () => {
    const tab = keeps ? tabStorage() : null;
    if (tab) leave(tab, notesStore.getState().keep());
    closeKembarDb();
  });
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
