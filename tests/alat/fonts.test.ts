// K7: the web font is the official package's file, shipped with its licence,
// in every weight the tokens ask for.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('self-hosted Roboto', () => {
  it('ships the licence of the installed package unchanged', () => {
    const licence = read('public/licenses/roboto-OFL.txt');
    expect(licence).toContain('SIL Open Font License, Version 1.1');
    expect(licence).toBe(read('node_modules/@fontsource/roboto/LICENSE'));
  });

  it('declares a face for each weight in tokens.css and names no other host', () => {
    const css = read('src/styles/fonts.css');
    const asked = new Set([...read('src/styles/tokens.css').matchAll(/(\d{3}) [\d.]+px\/[\d.]+px var\(--k-font/g)].map((m) => m[1]));
    const declared = [...css.matchAll(/font-weight: (\d+);/g)].map((m) => m[1]);
    expect(asked.size).toBeGreaterThan(0);
    expect(declared.sort()).toEqual([...asked].sort());
    expect(css).not.toMatch(/https?:|url\(['"]?\/\//);
  });
});
