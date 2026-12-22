// M07 shortcuts shared by the editor and the composer while a draft is open
// (shortcuts.json: finish-editing, toggle-checkboxes; W10 undo and redo).
import type { KeyboardEvent } from 'react';

type DraftActions = { finish: () => void; toggleChecks: () => void; undo: () => void; redo: () => void };

export function draftKeys(act: DraftActions) {
  return (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'enter') act.finish();
    else if (e.shiftKey && (e.code === 'Digit8' || k === '*')) act.toggleChecks();
    else if (k === 'z' && !e.shiftKey) act.undo();
    else if ((k === 'z' && e.shiftKey) || k === 'y') act.redo();
    else return;
    e.preventDefault();
  };
}
