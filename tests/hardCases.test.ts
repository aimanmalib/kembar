// `/?case=<name>`: the storage that makes each hard case happen.
import { describe, expect, it, vi } from 'vitest';
import { CASES, caseHome, caseIn, withWord } from '../src/app/dossier.ts';
import rules from '../src/data/rules.json';
import seedJson from '../src/data/seed.json';
import type { Seed } from '../src/data/seed.ts';
import { caseStore } from '../src/store/hardCases.ts';
import { memoryStorage } from '../src/store/memory.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import type { HardCase } from '../src/app/dossier.ts';

const open = (name: HardCase) => createNotesStore({ ...caseStore(name, seedJson as Seed), memory: () => memoryStorage() });

describe('the address of a hard case', () => {
  it('names one of the cases, and any other word opens none', () => {
    for (const name of CASES) expect(caseIn(new URL(caseHome(name), 'https://x.test').search)).toBe(name);
    for (const search of ['', '?case', '?case=', '?case=toString', '?q=slow']) expect(caseIn(search), search).toBeNull();
  });

  it('stays in the addresses inside the app, first and once', () => {
    expect(withWord('/archive', 'case=empty')).toEqual({ pathname: '/archive', search: '?case=empty' });
    expect(withWord('/search?q=milk&case=slow', 'case=empty')).toEqual({ pathname: '/search', search: '?case=empty&q=milk' });
  });
});

describe('the storage of a hard case', () => {
  it('slow: opens after four seconds, not before', async () => {
    vi.useFakeTimers();
    try {
      const s = open('slow');
      const done = s.getState().init();
      await vi.advanceTimersByTimeAsync(rules.hardCases.slowMs - 1);
      expect(s.getState().status).toBe('loading');
      await vi.advanceTimersByTimeAsync(1);
      await done;
      expect(s.getState().status).toBe('ready');
      expect(s.getState().snapshot?.notes).toHaveLength(seedJson.notes.length);
    } finally {
      vi.useRealTimers();
    }
  });

  it('empty: has no notes and no labels', async () => {
    const s = open('empty');
    await s.getState().init();
    expect(s.getState()).toMatchObject({ status: 'ready', snapshot: { notes: [], labels: [] } });
  });

  it('blocked: falls back to memory and says so', async () => {
    const s = open('blocked');
    await s.getState().init();
    expect(s.getState().status).toBe('memory');
    expect(s.getState().snapshot?.notes).toHaveLength(seedJson.notes.length);
  });

  it('refused: the first change is not stored, and trying again stores it', async () => {
    const s = open('refused');
    await s.getState().init();
    await s.getState().patch('note-2', { color: 'mint' });
    expect(s.getState().unsaved).toBe(true);
    await s.getState().retrySave();
    expect(s.getState().unsaved).toBe(false);
    await s.getState().refresh();
    expect(s.getState().snapshot?.notes.find((n) => n.id === 'note-2')?.color).toBe('mint');
  });
});
