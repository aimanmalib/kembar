/** Written by alat/offline/plugin.ts: true in a build that ships the worker, false in `vite dev`. */
declare const __OFFLINE__: boolean;

/** After the first load, keeps a copy of this build so the app opens without a connection (ADR 0042). */
export function keepOffline(): void {
  if (!__OFFLINE__ || !('serviceWorker' in navigator)) return;
  const register = () =>
    // A browser that refuses (blocked site data) still runs the app; it only needs the network.
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined);
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
