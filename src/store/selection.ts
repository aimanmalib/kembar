// W11 multi-select: the ids of the selected notes in this tab. The selection
// bar acts on them; changing view or pressing Escape clears them.
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

type SelectionState = {
  ids: string[];
  toggle(id: string): void;
  set(ids: string[]): void;
  clear(): void;
};

export const selectionStore = createStore<SelectionState>()((set, get) => ({
  ids: [],
  toggle(id) {
    const ids = get().ids;
    set({ ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  },
  set(ids) {
    set({ ids: [...new Set(ids)] });
  },
  clear() {
    if (get().ids.length) set({ ids: [] });
  },
}));

export function useSelection<T>(select: (s: SelectionState) => T): T {
  return useStore(selectionStore, select);
}

export const selection = () => selectionStore.getState();
