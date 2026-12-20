import { useEffect, useSyncExternalStore } from 'react';
import { prefsStore, type Prefs } from './prefs.ts';

export function usePrefs(): Prefs {
  return useSyncExternalStore(prefsStore.subscribe, prefsStore.get);
}

/** Mirrors the theme onto <html data-theme>, where tokens.css switches palettes. */
export function useThemeAttribute(theme: Prefs['theme']) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
