// Whether "Show the parts" is on. Off on every visit: the clone looks like the
// studied product until someone asks to see how it is built.
import { createStore } from 'zustand/vanilla';

export const partsStore = createStore<{ on: boolean; set(on: boolean): void }>()((set) => ({
  on: false,
  set: (on) => set({ on }),
}));
