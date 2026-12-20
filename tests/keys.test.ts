import { describe, expect, it } from 'vitest';
import shortcutsJson from '../src/data/shortcuts.json';
import type { ShortcutDoc } from '../src/data/shortcuts.ts';
import { comboOf, index, type KeyLike } from '../src/keys/match.ts';

const key = (k: string, extra: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});

describe('comboOf (M07)', () => {
  it('writes plain letters in lower case', () => {
    expect(comboOf(key('j'))).toBe('j');
    expect(comboOf(key('J', { shiftKey: true }))).toBe('Shift+j');
  });

  it('drops Shift from symbols typed with it, as the help page writes them', () => {
    expect(comboOf(key('?', { shiftKey: true }))).toBe('?');
    expect(comboOf(key('#', { shiftKey: true }))).toBe('#');
    expect(comboOf(key('/'))).toBe('/');
  });

  it('maps Ctrl and Command to Mod', () => {
    expect(comboOf(key('a', { ctrlKey: true }))).toBe('Mod+a');
    expect(comboOf(key('g', { metaKey: true }))).toBe('Mod+g');
    expect(comboOf(key('Enter', { ctrlKey: true }))).toBe('Mod+Enter');
  });

  it('reads the digit from the key code when Shift changes the character', () => {
    expect(comboOf(key('*', { code: 'Digit8', ctrlKey: true, shiftKey: true }))).toBe('Mod+Shift+8');
  });

  it('keeps Alt so Alt+j is not j', () => {
    expect(comboOf(key('j', { altKey: true }))).toBe('Alt+j');
  });
});

describe('index (M07)', () => {
  const map = index(shortcutsJson as ShortcutDoc);

  it('finds every combo of the official list', () => {
    for (const g of (shortcutsJson as ShortcutDoc).groups) {
      for (const s of g.shortcuts) for (const c of s.keys) expect(map.get(c.join('+'))?.id).toBe(s.id);
    }
  });

  it('resolves typed keys to shortcut ids', () => {
    expect(map.get(comboOf(key('?', { shiftKey: true })))?.id).toBe('help');
    expect(map.get(comboOf(key('K', { shiftKey: true })))?.id).toBe('note-move-prev');
    expect(map.get(comboOf(key('q')))).toBeUndefined();
  });
});
