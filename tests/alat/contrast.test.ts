// Text and muted text stay readable (WCAG 4.5:1) on every note colour, in both
// themes. The colours are read from tokens.css, so a new swatch is covered.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** Themes = the rule blocks that define note colours. */
const themes = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selector, body]) => ({
    name: selector!.includes('dark') ? 'dark' : 'light',
    tokens: Object.fromEntries(
      [...body!.matchAll(/(--k-[\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m): [string, string] => [m[1]!, m[2]!]),
    ),
  }))
  .filter((t) => Object.keys(t.tokens).some((k) => k.startsWith('--k-note-')));

describe('note colour contrast', () => {
  it('finds both themes', () => expect(themes.map((t) => t.name).sort()).toEqual(['dark', 'light']));

  it.each(themes)('$name: text and muted text reach 4.5:1 on every note colour', ({ tokens }) => {
    const low = Object.entries(tokens)
      .filter(([k]) => k.startsWith('--k-note-'))
      .flatMap(([k, bg]) => ['--k-fg', '--k-muted-on-color'].map((fg) => ({ on: k, fg, ratio: contrast(tokens[fg]!, bg) })))
      .filter((r) => !(r.ratio >= 4.5));
    expect(low).toEqual([]);
  });

  it('coloured surfaces use the readable muted tone', () =>
    expect(css).toMatch(/\[data-color\]:not\(\[data-color='default'\]\) \{\s*--k-muted: var\(--k-muted-on-color\);/));
});
