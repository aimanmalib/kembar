// The open note is part of the address, `?note=<id>`: Back closes it instead of
// leaving the page, a reload opens it again, and the address can be shared
// between tabs. Opening adds one step to the history; closing takes it back.
import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { NOTE } from '../app/address.ts';
import { useNavigate } from '../app/links.tsx';

/** Kept with the history step that opening a note added. */
type Step = { openedNote?: boolean } | null;

const noteIn = (search: string) => new URLSearchParams(search).get(NOTE);

export function useOpenNote() {
  const location = useLocation();
  const navigate = useNavigate();
  const here = useRef(location);
  /** The step of ours that the browser has not finished yet. */
  const underWay = useRef<'open' | 'close' | null>(null);
  const next = useRef<string | null>(null);
  const push = (id: string) => {
    underWay.current = 'open';
    const params = new URLSearchParams(here.current.search);
    params.set(NOTE, id);
    void navigate({ search: params.toString() }, { state: { openedNote: true } satisfies Step });
  };
  useLayoutEffect(() => {
    here.current = location;
    underWay.current = null;
    const id = next.current;
    next.current = null;
    if (id !== null) push(id);
  }, [location]);

  return {
    id: noteIn(location.search),
    /**
     * A card pressed while the browser is still on its way back waits for that step, or the step would undo it.
     * The second press of a double click does nothing: one note, one step.
     */
    open(id: string) {
      if (underWay.current === 'close') next.current = id;
      else if (underWay.current === null) push(id);
    },
    /** Takes the note out of the address. Does nothing when Back already did, or when it is under way. */
    close() {
      const { search, state } = here.current;
      if (underWay.current === 'close' || noteIn(search) === null) return;
      underWay.current = 'close';
      if ((state as Step)?.openedNote) {
        void navigate(-1);
        return;
      }
      // Opened from a link: there is no step of ours to take back.
      const params = new URLSearchParams(search);
      params.delete(NOTE);
      void navigate({ search: params.toString() }, { replace: true });
    },
  };
}
