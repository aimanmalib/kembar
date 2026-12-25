// Built as /sw.js when alat/offline/config.json says "enabled": false. Browsers
// that still have the worker fetch this one on their next visit; it deletes the
// copies and unregisters itself (ADR 0042).
import { dropCopies } from './copies.ts';

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('install', () => void self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(dropCopies().then(() => self.registration.unregister()));
});
