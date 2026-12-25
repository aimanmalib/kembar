/** Address of the page about this build. */
export const ABOUT = '/about';

/**
 * Builds a document title that always ends with the rehearsal label suffix
 * (the event label must show in the tab title too). The suffix text itself lives
 * in data, not here; this only guarantees it is present exactly once.
 */
export function withLabel(title: string, suffix: string): string {
  const base = title.trim();
  const tail = suffix.trim();
  if (!tail) return base;
  if (!base) return tail;
  if (base === tail || base.endsWith(` · ${tail}`)) return base;
  return `${base} · ${tail}`;
}
