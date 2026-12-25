// Keyboard shortcuts (M07): the list lives in shortcuts.json, taken
// from the text of the official help page cited by `source.ref` (an H-ID whose
// page path is listed in docs/OBSERVATION.md; no URL lives in src). This module checks
// the shape and renders key combos for a platform; it never fetches anything.

export type Combo = string[];
/** `own` marks a shortcut that is not on the help page: our addition (ADR 0041). */
export type Shortcut = { id: string; action: string; keys: Combo[]; own?: boolean };
export type ShortcutGroup = { name: string; shortcuts: Shortcut[] };
export type ShortcutDoc = {
  source: { title: string; ref: string; read: string; note?: string };
  groups: ShortcutGroup[];
};

/** Modifier keys allowed before the final key of a combo. `Mod` = Ctrl on PC, Command on Mac. */
export const MODIFIERS = ['Mod', 'Shift', 'Alt'] as const;
const NAMED_KEYS = new Set(['Enter', 'Escape']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Help-page reference IDs from docs/OBSERVATION.md, e.g. H01. */
export const REF_ID = /^H\d{2}$/;

function checkCombo(combo: Combo, where: string): void {
  if (combo.length === 0) throw new Error(`${where}: empty key combo`);
  const last = combo[combo.length - 1] ?? '';
  const mods = combo.slice(0, -1);
  if (!(last.length === 1 || NAMED_KEYS.has(last))) throw new Error(`${where}: unknown key ${last}`);
  for (const m of mods) {
    if (!(MODIFIERS as readonly string[]).includes(m)) throw new Error(`${where}: unknown modifier ${m}`);
  }
  if (new Set(mods).size !== mods.length) throw new Error(`${where}: repeated modifier`);
}

/** Throws with a readable reason when shortcuts.json drifts from the expected shape. */
export function checkShortcuts(doc: ShortcutDoc): ShortcutDoc {
  if (!REF_ID.test(doc.source.ref)) throw new Error('shortcuts: source.ref must be a help-page ID like H01');
  if (!DATE.test(doc.source.read)) throw new Error('shortcuts: source.read must be YYYY-MM-DD');
  const ids = new Set<string>();
  const combos = new Map<string, string>();
  for (const g of doc.groups) {
    if (g.shortcuts.length === 0) throw new Error(`shortcuts: group ${g.name} is empty`);
    for (const s of g.shortcuts) {
      if (ids.has(s.id)) throw new Error(`shortcuts: duplicate id ${s.id}`);
      ids.add(s.id);
      if (s.keys.length === 0) throw new Error(`shortcuts: ${s.id} has no keys`);
      for (const c of s.keys) {
        checkCombo(c, `shortcuts: ${s.id}`);
        const key = c.join('+');
        const other = combos.get(key);
        if (other) throw new Error(`shortcuts: ${s.id} and ${other} share ${key}`);
        combos.set(key, s.id);
      }
    }
  }
  return doc;
}

const LABELS: Record<'pc' | 'mac', Record<string, string>> = {
  pc: { Mod: 'Ctrl', Escape: 'Esc' },
  mac: { Mod: '⌘', Escape: 'Esc' },
};

/** Human label for a combo, e.g. ["Mod","Shift","8"] → "Ctrl + Shift + 8" on PC. */
export function formatCombo(combo: Combo, platform: 'pc' | 'mac'): string {
  return combo.map((k) => LABELS[platform][k] ?? k).join(' + ');
}
