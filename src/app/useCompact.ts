// Phone-width layout switch. The breakpoint lives in layout.json, so CSS keys
// off data-compact on the root instead of repeating the number in a media query.
import { useSyncExternalStore } from 'react';
import layout from '../data/layout.json';

const query = `(max-width: ${layout.compactMaxWidth}px)`;

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(query);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

export function useCompact(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
