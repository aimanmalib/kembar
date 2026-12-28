// W13: layout and theme persist per browser; so do the two list settings (H10) and the
// drawer. localStorage is synchronous, so the first render already uses the stored values.
// A copy on /two-tabs takes only the theme, and stores nothing (ADR 0064).
import { side } from '../app/dossier.ts';
import rules from '../data/rules.json';

export type Prefs = {
  layout: 'grid' | 'list';
  theme: 'light' | 'dark';
  /** "Add new items to the bottom"; off = to the top. */
  newItemsBottom: boolean;
  /** "Move checked items to bottom"; off = ticked items stay where they are. */
  checkedItemsBottom: boolean;
  /** Side drawer above phone width; null = never chosen, so the window width decides (ADR 0035). */
  drawer: 'open' | 'rail' | null;
};

export const defaultPrefs: Prefs = {
  layout: 'grid',
  theme: 'light',
  newItemsBottom: true,
  checkedItemsBottom: true,
  drawer: null,
};

export function parsePrefs(raw: string | null): Prefs {
  try {
    const p = JSON.parse(raw ?? '{}') as Partial<Prefs>;
    return {
      layout: p.layout === 'list' ? 'list' : 'grid',
      theme: p.theme === 'dark' ? 'dark' : 'light',
      newItemsBottom: p.newItemsBottom !== false,
      checkedItemsBottom: p.checkedItemsBottom !== false,
      drawer: p.drawer === 'open' || p.drawer === 'rail' ? p.drawer : null,
    };
  } catch {
    return { ...defaultPrefs };
  }
}

export function loadPrefs(): Prefs {
  try {
    const stored = parsePrefs(localStorage.getItem(rules.prefsKey));
    return side ? { ...defaultPrefs, theme: stored.theme } : stored;
  } catch {
    return { ...defaultPrefs };
  }
}

export function savePrefs(p: Prefs): void {
  if (side) return;
  try {
    localStorage.setItem(rules.prefsKey, JSON.stringify(p));
  } catch {
    // Storage blocked (private mode): the choice lasts for this tab only.
  }
}

type Listener = () => void;
let current: Prefs | null = null;
const listeners = new Set<Listener>();

/** Tiny external store for useSyncExternalStore: read once, write through. */
export const prefsStore = {
  get(): Prefs {
    current ??= loadPrefs();
    return current;
  },
  set(patch: Partial<Prefs>): void {
    current = { ...prefsStore.get(), ...patch };
    savePrefs(current);
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
