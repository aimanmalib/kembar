import { describe, expect, it } from 'vitest';
import { edgeSpeed, type EdgeSettings } from '../src/notes/edgeScroll.ts';

// Frozen settings: the shipped values live in src/data/layout.json and may change.
const s: EdgeSettings = { zonePx: 100, maxPxPerSec: 1000, maxFrameMs: 50 };
const view = { top: 60, bottom: 900 };

describe('edgeSpeed', () => {
  it('is zero between the two zones', () => {
    expect(edgeSpeed(400, 200, view, s)).toBe(0);
    expect(edgeSpeed(160, 400, view, s)).toBe(0);
    expect(edgeSpeed(800, 400, view, s)).toBe(0);
  });

  it('grows towards the edge and stops growing past it', () => {
    expect(edgeSpeed(850, 400, view, s)).toBe(500);
    expect(edgeSpeed(900, 400, view, s)).toBe(1000);
    expect(edgeSpeed(1200, 400, view, s)).toBe(1000);
    expect(edgeSpeed(110, 400, view, s)).toBe(-500);
    expect(edgeSpeed(0, 400, view, s)).toBe(-1000);
  });

  it('ignores an edge the pointer has not moved towards', () => {
    expect(edgeSpeed(850, 850, view, s)).toBe(0);
    expect(edgeSpeed(850, 890, view, s)).toBe(0);
    expect(edgeSpeed(100, 80, view, s)).toBe(0);
  });
});
