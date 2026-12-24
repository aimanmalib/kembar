import { describe, expect, it } from 'vitest';
import { editedLabel } from '../src/notes/edited.ts';
import { defaultPrefs, parsePrefs } from '../src/store/prefs.ts';

describe('prefs (W13)', () => {
  it('reads stored layout and theme and falls back on anything else', () => {
    expect(parsePrefs('{"layout":"list","theme":"dark"}')).toEqual({ ...defaultPrefs, layout: 'list', theme: 'dark' });
    expect(parsePrefs('{"newItemsBottom":false,"checkedItemsBottom":false}')).toEqual({
      ...defaultPrefs,
      newItemsBottom: false,
      checkedItemsBottom: false,
    });
    expect(parsePrefs('{"newItemsBottom":"no"}')).toEqual(defaultPrefs);
    expect(parsePrefs('{"layout":"tiles","theme":7}')).toEqual(defaultPrefs);
    expect(parsePrefs('{"drawer":"rail"}')).toEqual({ ...defaultPrefs, drawer: 'rail' });
    expect(parsePrefs('{"drawer":"open"}')).toEqual({ ...defaultPrefs, drawer: 'open' });
    expect(parsePrefs('{"drawer":true}')).toEqual(defaultPrefs);
    expect(parsePrefs('not json')).toEqual(defaultPrefs);
    expect(parsePrefs(null)).toEqual(defaultPrefs);
  });
});

describe('"Edited" label (W03)', () => {
  const now = new Date(2026, 5, 15, 18, 0);
  it('shows a time for today, a date this year, and a date with year before', () => {
    const today = new Date(2026, 5, 15, 9, 5);
    const time = today.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    expect(editedLabel(today.toISOString(), now, 'en-US')).toBe(`Edited ${time}`);
    expect(time).toMatch(/^9:05\sAM$/);
    expect(editedLabel(new Date(2026, 2, 3, 9, 5).toISOString(), now, 'en-US')).toBe('Edited Mar 3');
    expect(editedLabel(new Date(2025, 2, 3, 9, 5).toISOString(), now, 'en-US')).toBe('Edited Mar 3, 2025');
  });
});
