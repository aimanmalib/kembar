// `/?dossier` opens the Round 1 dossier as notes. The word in the address picks
// the store when the page loads, and stays in every address inside the app, so
// a reload, Back or a second tab shows the same notes. `/?try=left` and
// `/?try=right`, the two copies on /two-tabs, do the same (ADR 0064). So does
// `/?case=<name>`, a hard case that happens on every load (ADR 0068).
import { parsePath, type To } from 'react-router';

const DOSSIER = 'dossier';
const TRY = 'try';
const CASE = 'case';

/** Address of the dossier. It has its own store, so a link to it from the demo notes loads the page again. */
export const DOSSIER_HOME = `/?${DOSSIER}`;

export const asksForDossier = (search: string): boolean => new URLSearchParams(search).has(DOSSIER);

export type Side = 'left' | 'right';

/** Address of one of the two copies on /two-tabs. */
export const copyHome = (side: Side): string => `/?${TRY}=${side}`;

export function sideIn(search: string): Side | null {
  const side = new URLSearchParams(search).get(TRY);
  return side === 'left' || side === 'right' ? side : null;
}

/** The hard cases a visitor can open, in the order of the bar above them. */
export const CASES = ['slow', 'empty', 'blocked', 'refused'] as const;

export type HardCase = (typeof CASES)[number];

/** Address of one hard case. */
export const caseHome = (name: HardCase): string => `/?${CASE}=${name}`;

export function caseIn(search: string): HardCase | null {
  const asked = new URLSearchParams(search).get(CASE);
  return CASES.find((name) => name === asked) ?? null;
}

/** `to` with `word` (`dossier`, `try=left`) in its query, first and once. */
export function withWord(to: To, word: string): To {
  const { search = '', ...rest } = typeof to === 'string' ? parsePath(to) : to;
  const params = new URLSearchParams(search);
  params.delete(word.split('=')[0] as string);
  const others = params.toString();
  return { ...rest, search: `?${word}${others && `&${others}`}` };
}

const search = typeof window === 'undefined' ? '' : window.location.search;

/** Which copy on /two-tabs this page is, or null. This and inDossier hold for as long as the page is open: the store is made once. */
export const side = sideIn(search);

export const inDossier = !side && asksForDossier(search);

/** The hard case this page shows, or null. */
export const hardCase = side || inDossier ? null : caseIn(search);

const kept = side ? `${TRY}=${side}` : inDossier ? DOSSIER : hardCase ? `${CASE}=${hardCase}` : null;

/** An address inside the app, for the notes that are on screen. */
export const here = (to: To): To => (kept ? withWord(to, kept) : to);
