import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import label from '../src/data/label.json';

describe('Clone Hackathon label (K8)', () => {
  it('names the event and disclaims the target', () => {
    expect(label.text).toMatch(/^Clone Hackathon build · haX\.baby · not affiliated with \S/);
  });

  it('is the suffix of the page title', () => {
    expect(html).toContain(`${label.titleSuffix}</title>`);
  });
});
