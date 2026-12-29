// The undo history waits out a reload (ADR 0069). It is written once, when the
// page goes, to this tab's session storage, and taken out when the next page
// starts. So a copy of a tab that is still open finds nothing to take, and a
// tab that crashed starts with no history rather than an old one.
import type { Marks } from './marks.ts';
import type { History } from './notesStore.ts';

/** What one page of a tab leaves for the next: its undo history, and the step that wrote each field last. */
export type Kept = { history: History; marks: Marks };
export type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'kembar-undo';

/** Leaves `kept` for the next page of this tab; null leaves nothing. */
export function leave(tab: TabStorage, kept: Kept | null): void {
  try {
    if (kept) tab.setItem(KEY, JSON.stringify(kept));
    else tab.removeItem(KEY);
  } catch {
    // Full or blocked: the next page starts with nothing to undo.
  }
}

/** What the last page of this tab left, removed as it is read; null for nothing, or for what cannot be read. */
export function take(tab: TabStorage): Kept | null {
  try {
    const kept = JSON.parse(tab.getItem(KEY) ?? 'null') as Kept | null;
    tab.removeItem(KEY);
    return kept && Array.isArray(kept.history.undo) && Array.isArray(kept.history.redo) ? kept : null;
  } catch {
    return null;
  }
}
