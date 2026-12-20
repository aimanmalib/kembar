// M07: turn a keydown into the combo notation of shortcuts.json and find the
// shortcut it means. Pure (takes a plain event shape) so it is unit tested.
import type { Shortcut, ShortcutDoc } from '../data/shortcuts.ts';

export type KeyLike = {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

const LETTER = /^[a-z]$/i;

/**
 * The combo for an event, e.g. Shift+J → "Shift+j", Ctrl+Shift+8 → "Mod+Shift+8".
 * Symbols typed with Shift ("?", "#", "@") carry no Shift, as in the help page.
 */
export function comboOf(e: KeyLike): string {
  let key = e.key;
  if (e.shiftKey && e.code?.startsWith('Digit') && (e.ctrlKey || e.metaKey)) key = e.code.slice(5);
  if (LETTER.test(key)) key = key.toLowerCase();
  const named = key.length > 1;
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push('Mod');
  if (e.shiftKey && (LETTER.test(key) || named || /^\d$/.test(key))) mods.push('Shift');
  if (e.altKey) mods.push('Alt');
  return [...mods, key].join('+');
}

/** combo → shortcut, for every combo in the document. */
export function index(doc: ShortcutDoc): Map<string, Shortcut> {
  const map = new Map<string, Shortcut>();
  for (const g of doc.groups) for (const s of g.shortcuts) for (const c of s.keys) map.set(c.join('+'), s);
  return map;
}

/** True when keys typed into this element are text, not shortcuts. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null;
}
