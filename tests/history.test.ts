import { describe, expect, it } from 'vitest';
import { record, recordStep, redoStep, undoStep, type History } from '../src/notes/useHistory.ts';

const start: History<string> = { past: [], present: '', future: [], at: 0 };

describe('editor history (W10)', () => {
  it('joins quick edits into one step and separates slow ones', () => {
    let h = record(start, 'a', 1000, 600);
    h = record(h, 'ab', 1200, 600);
    h = record(h, 'abc', 2500, 600);
    expect(h.past).toEqual(['', 'ab']);
    h = undoStep(h);
    expect(h.present).toBe('ab');
    h = undoStep(h);
    expect(h.present).toBe('');
    expect(undoStep(h)).toBe(h);
  });

  it('redoes what was undone until a new edit clears it', () => {
    let h = record(start, 'x', 1000, 600);
    h = undoStep(h);
    h = redoStep(h);
    expect(h.present).toBe('x');
    h = undoStep(h);
    h = record(h, 'y', 5000, 600);
    expect(h.future).toEqual([]);
    expect(redoStep(h)).toBe(h);
  });

  it('a picture is its own step however quickly edits follow each other', () => {
    let h = record(start, 'text', 1000, 600);
    h = recordStep(h, 'text+a');
    h = recordStep(h, 'text');
    h = record(h, 'text!', 1010, 600);
    expect(h.past).toEqual(['', 'text', 'text+a', 'text']);
  });

  it('keeps at most `limit` steps', () => {
    let h = start;
    for (let i = 1; i <= 5; i++) h = record(h, String(i), i * 1000, 600, 3);
    expect(h.past).toEqual(['2', '3', '4']);
  });
});
