// The Round 1 deck as it is laid out (ADR 0036): text inside a diagram is 24 px
// or more on the 1920 px slide. The diagrams are images, so a check of the
// page's own text cannot see it.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const MIN_PX = 24;
type Slide = { jenis: string; gambar?: string };
const deck = JSON.parse(readFileSync('deck/kandungan.json', 'utf8')) as { slaid: Slide[] };
const diagrams = deck.slaid.flatMap((s) => (s.jenis === 'gambar' && s.gambar ? [s.gambar] : []));

test('text in the deck diagrams is large enough to read', async ({ page }) => {
  await page.goto(pathToFileURL('deck/index.html').href);
  // offsetWidth: the size on the 1920 px slide, before the deck is fitted to the window.
  const widths = await page.locator('.slide .bingkai img').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).offsetWidth));
  expect(diagrams.length).toBeGreaterThan(0);
  expect(widths).toHaveLength(diagrams.length);
  diagrams.forEach((file, i) => {
    const svg = readFileSync(`deck/${file}`, 'utf8');
    const width = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]);
    const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(sizes.length, file).toBeGreaterThan(0);
    expect((Math.min(...sizes) * (widths[i] as number)) / width, file).toBeGreaterThanOrEqual(MIN_PX);
  });
});
