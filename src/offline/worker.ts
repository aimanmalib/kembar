// The service worker, built as /sw.js (ADR 0042). It keeps one complete copy of
// the current build. The page comes from the network, and from the copy only
// when the network fails. Hashed files never change, so the copy answers first.
import { copyName, dropCopies } from './copies.ts';

declare const self: ServiceWorkerGlobalScope;
/** Written by alat/offline/plugin.ts. */
declare const __OFFLINE_BUILD__: { version: string; files: string[] };

const build = __OFFLINE_BUILD__;
const COPY = copyName(build.version);
const PAGE = '/';

async function keepCopy(): Promise<void> {
  // The page is asked for again: the browser's own cache may hold an older one.
  const page = await fetch(PAGE, { cache: 'no-cache' });
  const named = (await page.clone().text()).match(/\/assets\/[\w.-]+/g) ?? [];
  // A deploy can land between /sw.js and this request. Then the page is of
  // another build: stop here, and the next visit installs a matching pair.
  if (!page.ok || named.length === 0 || named.some((file) => !build.files.includes(file))) {
    throw new Error('The page and the worker are from different builds');
  }
  const copy = await caches.open(COPY);
  await copy.addAll(build.files);
  await copy.put(PAGE, page);
}

/** A copy that is missing or unreadable is not an answer; the caller has another. */
const fromCopy = (request: Request | string) => caches.match(request, { cacheName: COPY, ignoreVary: true }).catch(() => undefined);

async function openPage(request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch (offline) {
    const page = await fromCopy(PAGE);
    if (page) return page;
    throw offline;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(keepCopy().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(dropCopies(COPY).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (build.files.includes(url.pathname)) event.respondWith(fromCopy(request).then((hit) => hit ?? fetch(request)));
});
