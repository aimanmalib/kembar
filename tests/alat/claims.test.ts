// The numbers a judge reads in the README, the notes, the dossier and the deck
// are the ones the reports and the source give. A new report or a changed limit
// fails here until every page says the same.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadInput } from '../../alat/dek/figures.ts';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ');
const json = <T>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as T;

const readme = read('README.md');
const notes = read('NOTES.md');
const dossier = read('docs/ROUND-1.md');
const deck = read('deck/kandungan.json');

type Report = {
  unit: { passed: number };
  e2e: { passed: number; projects: Record<string, { passed: number }>; console: { errors: number; warnings: number }; axe: { serious: number; critical: number; views: number } };
};
const { unit, e2e } = json<Report>('laporan/gerbang.json');
const chromium = e2e.projects['chromium-1440']?.passed;
const webkit = e2e.projects['webkit-iphone13']?.passed;

/** The different numbers a page gives for one claim; the claim must be there. */
function said(page: string, pattern: RegExp): number[] {
  const found = [...page.matchAll(pattern)].map((m) => Number(m[1]));
  expect(found, `${pattern} is not on the page`).not.toEqual([]);
  return [...new Set(found)];
}

describe('numbers a judge reads', () => {
  it('state the test results of the report', () => {
    expect(said(readme, /Unit tests \| (\d+) pass/g)).toEqual([unit.passed]);
    expect(said(readme, /Browser tests \| (\d+) pass/g)).toEqual([e2e.passed]);
    expect(said(readme, /Console errors or warnings in those tests \| (\d+)/g)).toEqual([e2e.console.errors + e2e.console.warnings]);
    expect(said(readme, /axe findings \| (\d+) in/g)).toEqual([e2e.axe.serious + e2e.axe.critical]);
    expect(said(dossier, /(\d+) unit tests/g)).toEqual([unit.passed]);
    expect(said(dossier, /(\d+) browser tests/g)).toEqual([e2e.passed]);
    for (const page of [readme, dossier, deck]) {
      expect(said(page, /(\d+) in Chromium at 1440 px/g)).toEqual([chromium]);
      expect(said(page, /(\d+) in WebKit as iPhone 13/g)).toEqual([webkit]);
    }
    for (const page of [readme, dossier]) expect(said(page, /in (\d+) views/g)).toEqual([e2e.axe.views]);
  });

  it('state the parity of the report, both ways of counting', () => {
    type Category = { weight: number; items: number; counted: number; passed: number };
    const { categories, percent } = json<{ categories: Category[]; percent: number }>('laporan/pariti.json');
    const sum = (f: (c: Category) => number) => categories.reduce((n, c) => n + f(c), 0);
    const strict = Number(sum((c) => (c.weight * c.passed) / c.items).toFixed(1));
    expect(said(notes, /There are (\d+) checklist items/g)).toEqual([sum((c) => c.items)]);
    expect(said(notes, /and (\d+) have a reference/g)).toEqual([sum((c) => c.counted)]);
    expect(said(notes, /Of those, (\d+) pass/g)).toEqual([sum((c) => c.passed)]);
    expect(said(readme, /Weighted parity: \*\*([\d.]+) %/g)).toEqual([percent]);
    expect(said(notes, /which gives ([\d.]+) % by weight/g)).toEqual([percent]);
    expect(said(readme, /as zero, parity is ([\d.]+) %/g)).toEqual([strict]);
    expect(said(notes, /counted as zero it is ([\d.]+) %/g)).toEqual([strict]);
  });

  it('state the sizes and limits of the source', () => {
    const { tokens, shortcuts, dbVersion } = loadInput();
    const keys = shortcuts.groups.flatMap((g) => g.shortcuts).length;
    const rules = json<{ trashDays: number; draftSaveMs: number }>('src/data/rules.json');
    expect(said(dossier, /(\d+) custom properties/g)).toEqual([Object.keys(tokens).length]);
    expect(said(dossier, /The (\d+) shortcuts/g)).toEqual([keys]);
    expect(said(readme, /the (\d+) shortcuts/g)).toEqual([keys]);
    expect(said(dossier, /schema is at version (\d+)/g)).toEqual([dbVersion]);
    expect(said(notes, /empties itself after (\d+) days/g)).toEqual([rules.trashDays]);
    const seconds = [rules.draftSaveMs / 1000];
    expect(said(notes, /starts at most ([\d.]+) seconds after a change/g)).toEqual(seconds);
    for (const page of [readme, dossier]) expect(said(page, /the last ([\d.]+) seconds/g)).toEqual(seconds);
  });
});
