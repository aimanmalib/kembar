// `/?dossier` opens the Round 1 dossier as notes. The word in the address picks
// the store when the page loads, and stays in every address inside the app, so
// a reload, Back or a second tab shows the same notes.
import { parsePath, type To } from 'react-router';

const DOSSIER = 'dossier';

/** Address of the dossier. It has its own store, so a link to it from the demo notes loads the page again. */
export const DOSSIER_HOME = `/?${DOSSIER}`;

export const asksForDossier = (search: string): boolean => new URLSearchParams(search).has(DOSSIER);

/** `to` with the dossier in its query, first and once. */
export function withDossier(to: To): To {
  const { search = '', ...rest } = typeof to === 'string' ? parsePath(to) : to;
  const params = new URLSearchParams(search);
  params.delete(DOSSIER);
  const others = params.toString();
  return { ...rest, search: `?${DOSSIER}${others && `&${others}`}` };
}

/** True for as long as this page is open: the store is made once. */
export const inDossier = typeof window !== 'undefined' && asksForDossier(window.location.search);

/** An address inside the app, for the notes that are on screen. */
export const here = (to: To): To => (inDossier ? withDossier(to) : to);
