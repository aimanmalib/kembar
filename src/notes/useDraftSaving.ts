// Saves a draft while it is being typed: at most rules.draftSaveMs after a
// change, and at once when the page is hidden (another tab or app). A reload
// ends the page before a last write can finish, so it relies on the timer. The
// owner calls `finish` when it closes; leaving the view does it too.
import { useEffect, useRef } from 'react';
import rules from '../data/rules.json';

type Session<T> = { save(value: T): Promise<unknown>; finish(value: T): Promise<unknown> };

export function useDraftSaving<T, S extends Session<T>>(value: T, open: () => S) {
  const session = useRef<S | null>(null);
  session.current ??= open();
  const latest = useRef(value);
  const first = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finished = useRef(false);

  const flush = useRef(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!finished.current) void session.current?.save(latest.current);
  });

  useEffect(() => {
    latest.current = value;
    // Not restarted by the next key: steady typing is stored as it goes.
    timer.current ??= setTimeout(flush.current, rules.draftSaveMs);
  }, [value]);

  useEffect(() => {
    const save = flush.current;
    const onHidden = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      clearTimeout(timer.current);
      timer.current = undefined;
      if (!finished.current && latest.current !== first.current) void session.current?.finish(latest.current);
    };
  }, []);

  /** Stops the background saves and returns the session for the owner's last one. */
  return (): S => {
    finished.current = true;
    clearTimeout(timer.current);
    return session.current!;
  };
}
