# 0034: The search box owns its text

Status: accepted (2026-12-24).

## Context

The search box showed the text it read from the router's location. The router
renders each navigation inside a React transition, so with quick typing the
location is a few letters old. React then put the old text back into the box and
the next letter was added to that. Typing "meeting notes" without a pause could
leave "min ntes".

## Decision

1. `SearchBox` keeps the text in its own state. Each change also writes the
   `/search` address, replacing the history entry while on that page.
2. When it needs the current query it reads `window.location`, not the router's
   location. The address changes at once; the router's copy arrives later.
3. When the router's location changes, the box copies the text from the address.
   After typing the two are already equal, so nothing happens. After Back, the
   cross, Escape or a filter link, the box follows.
4. The type, label and colour filters are read from the address too, so typing
   keeps them.
5. Escape pressed while an input method is composing is left to that method.
   Otherwise the browser's own Escape is cancelled: Chromium clears a search
   field, and that late change would open the search page again.

A delay before writing the address was rejected: results would lag, and point 3
would need to tell our own late writes from someone else's.

## Consequences

- `e2e/search-typing.spec.ts` types without pauses in Chromium and WebKit. It
  failed in both engines on the old code.
- The input method test runs in Chromium only; Playwright cannot drive one in
  WebKit.

## Rollback

Revert the commit. No stored data is involved.
