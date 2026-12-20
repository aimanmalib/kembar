// V15 / W10 snackbar: one message at a time, optionally with Undo. The UI
// hides it after rules.toastMs; a new message replaces the old one.
import { createStore } from 'zustand/vanilla';

export type Toast = { id: number; text: string; undo: boolean };

type ToastState = {
  toast: Toast | null;
  show(text: string, undo?: boolean): void;
  hide(id?: number): void;
};

let next = 0;

export const toastStore = createStore<ToastState>()((set, get) => ({
  toast: null,
  show(text, undo = true) {
    set({ toast: { id: ++next, text, undo } });
  },
  hide(id) {
    if (id === undefined || get().toast?.id === id) set({ toast: null });
  },
}));
