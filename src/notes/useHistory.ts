// W10 in the editor: a local undo/redo history of the draft. Edits that come
// within rules.editorHistoryMs of each other join one step, like typing a word.
import { useCallback, useRef, useState } from 'react';
import rules from '../data/rules.json';

export type History<T> = { past: T[]; present: T; future: T[]; at: number };

export function record<T>(
  h: History<T>,
  next: T,
  now: number,
  joinMs = rules.editorHistoryMs,
  limit = rules.editorHistoryLimit,
): History<T> {
  if (Object.is(next, h.present)) return h;
  const join = h.past.length > 0 && now - h.at < joinMs;
  const past = join ? h.past : [...h.past, h.present].slice(-limit);
  return { past, present: next, future: [], at: now };
}

export function undoStep<T>(h: History<T>): History<T> {
  const prev = h.past.at(-1);
  if (prev === undefined) return h;
  return {
    past: h.past.slice(0, -1),
    present: prev,
    future: [h.present, ...h.future],
    at: 0,
  };
}

export function redoStep<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  if (next === undefined) return h;
  return { past: [...h.past, h.present], present: next, future: rest, at: 0 };
}

export function useHistory<T>(initial: T) {
  const [h, setH] = useState<History<T>>({
    past: [],
    present: initial,
    future: [],
    at: 0,
  });
  const clock = useRef(() => Date.now());
  const set = useCallback((next: T) => setH((cur) => record(cur, next, clock.current())), []);
  const undo = useCallback(() => setH(undoStep), []);
  const redo = useCallback(() => setH(redoStep), []);
  return {
    value: h.present,
    set,
    undo,
    redo,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
  };
}
