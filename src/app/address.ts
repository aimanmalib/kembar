// The addresses the app shell asks about by name, and the one way to ask.

/** Address of the page about this build. */
export const ABOUT = '/about';
/** Address of the search page. */
export const SEARCH = '/search';

/**
 * True when `pathname` is the page at `address`. The router opens a page for
 * any case and for slashes at the end (`/About/`), so a plain `===` would miss
 * addresses that do show the page.
 */
export const isAt = (pathname: string, address: string): boolean => pathname.replace(/\/+$/, '').toLowerCase() === address;
