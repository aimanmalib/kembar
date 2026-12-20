import { describe, expect, it } from 'vitest';
import { neighbour } from '../src/notes/roving.ts';
import { invert } from '../src/ui/motion.ts';

// Two columns: 0 (0,0) 1 (256,0) 2 (0,120) 3 (256,200) 4 (0,300)
const at = [
  { x: 0, y: 0 },
  { x: 256, y: 0 },
  { x: 0, y: 120 },
  { x: 256, y: 200 },
  { x: 0, y: 300 },
];

describe('neighbour (M08 roving focus)', () => {
  it('moves down and up within a column', () => {
    expect(neighbour(0, 'ArrowDown', 5, at)).toBe(2);
    expect(neighbour(2, 'ArrowDown', 5, at)).toBe(4);
    expect(neighbour(4, 'ArrowUp', 5, at)).toBe(2);
    expect(neighbour(1, 'ArrowDown', 5, at)).toBe(3);
  });

  it('moves sideways to the card closest in height', () => {
    expect(neighbour(2, 'ArrowRight', 5, at)).toBe(3);
    expect(neighbour(4, 'ArrowRight', 5, at)).toBe(3);
    expect(neighbour(1, 'ArrowLeft', 5, at)).toBe(0);
  });

  it('stays put at an edge', () => {
    expect(neighbour(0, 'ArrowUp', 5, at)).toBe(0);
    expect(neighbour(0, 'ArrowLeft', 5, at)).toBe(0);
    expect(neighbour(4, 'ArrowDown', 5, at)).toBe(4);
  });

  it('walks the array as one column in list view', () => {
    expect(neighbour(1, 'ArrowDown', 3)).toBe(2);
    expect(neighbour(2, 'ArrowRight', 3)).toBe(2);
    expect(neighbour(1, 'ArrowUp', 3)).toBe(0);
    expect(neighbour(0, 'ArrowLeft', 3)).toBe(0);
  });
});

describe('invert (M01 FLIP)', () => {
  it('maps the dialog box back onto the card box', () => {
    const card = { left: 100, top: 200, width: 240, height: 120 };
    const dialog = { left: 400, top: 100, width: 600, height: 300 };
    expect(invert(card, dialog)).toBe('translate(-300px, 100px) scale(0.4, 0.4)');
  });

  it('does not divide by zero', () => {
    expect(invert({ left: 0, top: 0, width: 10, height: 10 }, { left: 0, top: 0, width: 0, height: 0 })).toBe(
      'translate(0px, 0px) scale(1, 1)',
    );
  });
});
