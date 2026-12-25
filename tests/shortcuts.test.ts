import { describe, expect, it } from 'vitest';
import shortcutsJson from '../src/data/shortcuts.json';
import { checkShortcuts, formatCombo, REF_ID, type ShortcutDoc } from '../src/data/shortcuts.ts';
import observation from '../docs/OBSERVATION.md?raw';

const doc = shortcutsJson as ShortcutDoc;

function fixture(): ShortcutDoc {
  return {
    source: { title: 'Help', ref: 'H01', read: '2026-12-19' },
    groups: [
      {
        name: 'App',
        shortcuts: [
          { id: 'a', action: 'One', keys: [['c']] },
          { id: 'b', action: 'Two', keys: [['Escape'], ['Mod', 'Enter']] },
        ],
      },
    ],
  };
}

describe('shortcuts.json', () => {
  it('passes the shape check', () => {
    expect(() => checkShortcuts(doc)).not.toThrow();
  });

  it('cites a help page by an H-ID listed in the observation log, read on a real date', () => {
    expect(doc.source.ref).toMatch(REF_ID);
    expect(observation).toMatch(new RegExp(`^\\| ${doc.source.ref} \\|`, 'm'));
    expect(Number.isNaN(Date.parse(doc.source.read))).toBe(false);
  });

  it('keeps URLs out of the data file (clean-room grep, ADR 0009)', () => {
    expect(JSON.stringify(doc)).not.toMatch(/https?:|\.google\./i);
  });

  it('marks exactly the shortcuts that are not on the help page (ADR 0041)', () => {
    const own = doc.groups.flatMap((g) => g.shortcuts).filter((s) => s.own);
    expect(own.map((s) => s.id)).toEqual(['undo', 'redo']);
  });

  it('keeps every shortcut in a named group', () => {
    expect(doc.groups.length).toBeGreaterThan(0);
    for (const g of doc.groups) {
      expect(g.name.length).toBeGreaterThan(0);
      expect(g.shortcuts.length).toBeGreaterThan(0);
    }
  });
});

describe('checkShortcuts', () => {
  it('accepts a well-formed document', () => {
    expect(() => checkShortcuts(fixture())).not.toThrow();
  });

  it('rejects duplicate ids', () => {
    const d = fixture();
    d.groups[0]!.shortcuts[1]!.id = 'a';
    expect(() => checkShortcuts(d)).toThrow(/duplicate id a/);
  });

  it('rejects two actions on the same combo', () => {
    const d = fixture();
    d.groups[0]!.shortcuts[1]!.keys = [['c']];
    expect(() => checkShortcuts(d)).toThrow(/share c/);
  });

  it('rejects unknown modifiers and keys', () => {
    const d = fixture();
    d.groups[0]!.shortcuts[0]!.keys = [['Hyper', 'c']];
    expect(() => checkShortcuts(d)).toThrow(/unknown modifier Hyper/);
    d.groups[0]!.shortcuts[0]!.keys = [['PageDown']];
    expect(() => checkShortcuts(d)).toThrow(/unknown key PageDown/);
  });

  it('rejects a source that is not an H-ID and a bad read date', () => {
    const d = fixture();
    d.source.ref = 'https://example.com/help';
    expect(() => checkShortcuts(d)).toThrow(/H01/);
    const e = fixture();
    e.source.read = '19 Dec';
    expect(() => checkShortcuts(e)).toThrow(/YYYY-MM-DD/);
  });

  it('rejects empty groups and shortcuts without keys', () => {
    const d = fixture();
    d.groups[0]!.shortcuts = [];
    expect(() => checkShortcuts(d)).toThrow(/empty/);
    const e = fixture();
    e.groups[0]!.shortcuts[0]!.keys = [];
    expect(() => checkShortcuts(e)).toThrow(/no keys/);
  });
});

describe('formatCombo', () => {
  it('names the platform modifier', () => {
    expect(formatCombo(['Mod', 'Shift', '8'], 'pc')).toBe('Ctrl + Shift + 8');
    expect(formatCombo(['Mod', 'g'], 'mac')).toBe('⌘ + g');
    expect(formatCombo(['Escape'], 'pc')).toBe('Esc');
  });
});
