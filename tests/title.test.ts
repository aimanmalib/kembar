import { describe, expect, it } from 'vitest';
import { withLabel } from '../src/app/title.ts';

describe('withLabel', () => {
  const suffix = 'Rehearsal label';

  it('appends the suffix with a middle-dot separator', () => {
    expect(withLabel('Notes', suffix)).toBe('Notes · Rehearsal label');
  });

  it('does not duplicate a suffix that is already present', () => {
    expect(withLabel('Notes · Rehearsal label', suffix)).toBe('Notes · Rehearsal label');
    expect(withLabel(suffix, suffix)).toBe(suffix);
  });

  it('falls back to whichever side is non-empty', () => {
    expect(withLabel('  ', suffix)).toBe(suffix);
    expect(withLabel('Notes', '  ')).toBe('Notes');
  });
});
