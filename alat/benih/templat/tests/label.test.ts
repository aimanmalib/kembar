import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';

describe('Clone Hackathon label', () => {
  it('names the event and disclaims the target in the page itself, before any script runs', () => {
    expect(html).toMatch(/<p data-testid="event-label">Clone Hackathon build · haX\.baby · not affiliated with \S[^<]*<\/p>/);
  });

  it('is the suffix of the page title', () => {
    expect(html).toMatch(/ · Clone Hackathon build<\/title>/);
  });
});
