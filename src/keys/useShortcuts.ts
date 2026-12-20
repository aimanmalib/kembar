// M07: one window keydown listener for the global shortcuts in shortcuts.json.
// Keys typed into a field, or pressed while a dialog or menu is open, are left
// alone, as are combos the browser already handled.
import { useEffect } from 'react';
import doc from '../data/shortcuts.json';
import { checkShortcuts, type ShortcutDoc } from '../data/shortcuts.ts';
import { GLOBAL } from './actions.ts';
import { comboOf, index, isTyping } from './match.ts';

const byCombo = index(checkShortcuts(doc as ShortcutDoc));

function blocked(): boolean {
  return document.querySelector('dialog[open], [role="menu"], [role="listbox"]') !== null;
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || isTyping(e.target) || blocked()) return;
      const shortcut = byCombo.get(comboOf(e));
      const run = shortcut ? GLOBAL[shortcut.id] : undefined;
      if (run?.()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
