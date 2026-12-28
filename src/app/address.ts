// The addresses the app shell asks about by name, and the one way to ask.

/** Address of the page about this build. */
export const ABOUT = '/about';
/** Address of the page with two copies of the app side by side. */
export const TWO_TABS = '/two-tabs';
/** Address of the search page. */
export const SEARCH = '/search';
/** Search parameter that names the open note: `?note=<id>`. */
export const NOTE = 'note';

/** The query without the open note: it says which list is on screen, so opening a note does not change it. */
export function listQuery(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(NOTE);
  return params.toString();
}

/**
 * True when `pathname` is the page at `address`. The router opens a page for
 * any case and for slashes at the end (`/About/`), so a plain `===` would miss
 * addresses that do show the page.
 */
export const isAt = (pathname: string, address: string): boolean => pathname.replace(/\/+$/, '').toLowerCase() === address;
