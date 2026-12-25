# 0042: The app opens without a connection

Status: accepted (2026-12-25)

## Context

Notes are stored in the browser, but the page itself came from the server on
every visit. A reload without a connection showed the browser's error page, so
the notes were there and could not be reached.

## Decision

1. The build writes one small service worker, `/sw.js`, from `src/offline/`. It
   is our own code; no library is added.
2. The worker keeps one complete copy of the build it belongs to: the page and
   its hashed files. The version is a hash of everything the build produced.
3. The page comes from the network first, and from the copy only when the
   request fails. So a new build shows on the first load online. Hashed files
   never change, so the copy answers for them first.
4. If a deploy lands while the copy is being made, the page and the worker do
   not match. The worker then refuses to install, and the next visit tries again.
5. A new worker takes over at once and deletes the copies of other builds.
6. nginx sends `/sw.js` with `Cache-Control: no-store`, and 404 when a build
   has none. The content policy is unchanged: `default-src 'self'` covers it.
7. `vite dev` has no worker.

## Turning it off

Set `"enabled": false` in `alat/offline/config.json` and deploy. The build then
ships `src/offline/off.ts` as `/sw.js`. A browser that has the worker fetches
that file on its next visit online; it deletes the copies and unregisters.
Deleting `/sw.js` does not do this: browsers keep a worker whose file is
missing. For the same reason, rolling back to an image from before this decision
leaves the worker in place. Pages then still come from the network first; only
a visit without a connection would show the newer copy.

## Consequences

- The first visit needs a connection, and so does the time it takes to copy
  about 0.6 MB, most of which the browser already has.
- A connection that is up but very slow is waited for; there is no time limit.
- A server that answers with an error is shown as it is. The copy is used only
  when nothing answers.
- A browser that refuses service workers runs the app as before.
- Without a connection every address of this site opens the app, as nginx does
  for addresses it does not know.
- Offline was not observed in the studied product here; no parity item counts it.
- The finale project carries the same files and the same switch.
