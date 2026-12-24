// Window-width switches. The breakpoints live in layout.json, so CSS keys off
// data-compact and data-open instead of repeating the numbers in media queries.
import { useSyncExternalStore } from 'react';
import layout from '../data/layout.json';

function maxWidthHook(px: number) {
  const query = `(max-width: ${px}px)`;
  const subscribe = (onChange: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  };
  return (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/** Phone frame: overlay drawer, two narrow columns, full-screen editor. */
export const useCompact = maxWidthHook(layout.compactMaxWidth);

/** Too narrow for the open drawer beside the grid: it starts as the icon rail. */
export const useRailWidth = maxWidthHook(layout.railMaxWidth);
