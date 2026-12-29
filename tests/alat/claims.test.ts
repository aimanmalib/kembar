// The numbers a judge reads in the README, the notes, the dossier and the deck
// are the ones the reports and the source give. A new report or a changed limit
// fails here until every page says the same.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadInput } from '../../alat/dek/figures.ts';
import { between } from '../../alat/gerbang/readme.ts';
import { countFiles, sizeSentence } from '../../alat/gerbang/saizRepo.ts';
import { gate } from '../../alat/gerbang/settings.ts';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ');
const json = <T>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as T;

const readme = read('README.md');
const parityPage = read('docs/PARITY.md');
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

describe('what a judge can run or open', () => {
  it('is named where the judge reads: the checks page and the table of drag states', () => {
    const { checks } = json<{ checks: { run: string } }>('src/data/about.json');
    for (const page of [readme, dossier]) expect(page).toContain(checks.run);
    for (const page of [readme, dossier, deck]) {
      expect(page).toContain('kembar.sasateguh.com/about');
      expect(page).toContain('Show the parts');
      expect(page).toMatch(/HARDEST-WORKFLOW\.md/);
    }
    expect(dossier).toContain('](HARDEST-WORKFLOW.md)');
    // The link sits in the introduction: the answers stay word for word as the form has them.
    const answers = dossier.slice(dossier.indexOf('## Entry'));
    expect(answers).toContain('Every state and its test: docs/HARDEST-WORKFLOW.md.');
    expect(answers).not.toContain('](');
  });

  it('comes in the amounts the source gives', () => {
    const { changes } = json<{ changes: number }>('src/data/checkRun.json');
    const cases = readFileSync('docs/EDGE-CASES.md', 'utf8').match(/^\| .*`(?:e2e|tests)\//gm)?.length;
    const amounts = (page: string) => new Set([...page.matchAll(/([\d,]+) random changes/g)].map((m) => Number(m[1]?.replace(',', ''))));
    const bar = json<{ dossier: { text: string } }>('src/data/ui.json').dossier.text;
    for (const page of [readme, dossier, bar]) expect([...amounts(page)]).toEqual([changes]);
    expect(said(readme, /\[(\d+) edge cases\]/g)).toEqual([cases]);
    expect(said(read('docs/EDGE-CASES.md'), /(\d+) cases that are easy/g)).toEqual([cases]);
    expect(said(dossier, /all (\d+) with tests/g)).toEqual([cases]);
  });
});

describe('the component tree in the dossier', () => {
  it('puts each component under one that draws it', () => {
    const { parts } = json<{ parts: { name: string; in: string[] }[] }>('src/data/parts.json');
    const lines = readFileSync('docs/ROUND-1.md', 'utf8').split('\n');
    const above: string[] = ['App'];
    let placed = 0;
    for (const line of lines.slice(lines.findIndex((l) => l.trim() === 'App') + 1)) {
      const item = /^( *)- (.*)$/.exec(line);
      if (!item && line.trim()) break;
      if (!item) continue;
      const depth = (item[1] as string).length / 2 + 1;
      const found = parts.filter((p) => new RegExp(`\\b${p.name}\\b`).test(item[2] as string));
      const first = found.find((p) => (item[2] as string).startsWith(p.name));
      above.length = depth;
      above.push(first?.name ?? '');
      for (const part of found) {
        // A part named after another on its line is drawn by it, or beside it.
        const under = [above[depth - 1], ...(part === first ? [] : [first?.name])];
        expect(under.some((name) => name !== undefined && part.in.includes(name)), `${part.name} under ${under.join(' or ')}`).toBe(true);
        placed += 1;
      }
    }
    expect(placed).toBeGreaterThanOrEqual(12);
  });
});

describe('numbers a judge reads', () => {
  it('state the test results of the report', () => {
    expect(said(readme, /Unit tests \| (\d+) pass/g)).toEqual([unit.passed]);
    expect(said(readme, /Browser tests \| (\d+) pass/g)).toEqual([e2e.passed]);
    expect(said(readme, /Console errors or warnings in those tests \| (\d+)/g)).toEqual([e2e.console.errors + e2e.console.warnings]);
    expect(said(readme, /axe findings \| (\d+) in/g)).toEqual([e2e.axe.serious + e2e.axe.critical]);
    expect(said(dossier, /(\d+) unit tests/g)).toEqual([unit.passed]);
    expect(said(dossier, /(\d+) browser tests/g)).toEqual([e2e.passed]);
    // The line under the demo link, before the table.
    expect(said(readme, /(\d+) unit tests and \d+ browser tests pass/g)).toEqual([unit.passed]);
    expect(said(readme, /\d+ unit tests and (\d+) browser tests pass/g)).toEqual([e2e.passed]);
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
    expect(said(parityPage, /Weighted parity: \*\*([\d.]+) %/g)).toEqual([percent]);
    expect(said(notes, /which gives ([\d.]+) % by weight/g)).toEqual([percent]);
    expect(said(parityPage, /as zero, parity is ([\d.]+) %/g)).toEqual([strict]);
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
    for (const page of [readme, dossier, notes]) {
      expect(said(page, /the last ([\d.]+) seconds/g)).toEqual(seconds);
      expect(said(page, /the last ([\d.]+) seconds, longer on a busy machine/g)).toEqual(seconds);
    }
  });
});

describe('the hours of the finale', () => {
  const row = (words: string) => {
    const found = readFileSync('docs/FINALE.md', 'utf8').split('\n').filter((l) => l.startsWith('| ') && l.includes(words));
    expect(found, words).toHaveLength(1);
    const [, from, to] = /^\| (\d+) to (\d+) \|/.exec(found[0] as string) ?? [];
    return { from, to };
  };
  const note = json<{ notes: { title: string; text: string }[] }>('src/data/dossier.json').notes.find((n) => n.title === 'The 72 hours')?.text ?? '';

  it('are those of the plan in the README and in the dossier note: the last full check, the freeze and what is left after it', () => {
    const check = row('feature freeze');
    const last = row('Submitted');
    const spare = row('Nothing is planned here');
    expect(last.from).toBe(check.to);
    expect(readme).toContain(`final pass ${check.from} to ${check.to} |`);
    for (const role of ['Frontend craft', 'System logic']) expect(readme).toContain(`| ${role} | 0 to ${check.to} |`);
    expect(readme).toContain(`The feature list closes at hour ${check.to}. Hours ${last.from} to ${last.to} hold only fixes`);
    expect(Number(spare.to) - Number(spare.from)).toBe(2);
    expect(readme).toContain('the last two are spare');
    expect(note).toMatch(new RegExp(`- ${check.from} to ${check.to} h\\. QA: .* Freeze\\.`));
    expect(note).toContain(`- ${last.from} to ${last.to} h: fixes, setup guide, video.`);
    const nights = /starting at hours ([\d, and]+)\./.exec(readFileSync('docs/FINALE.md', 'utf8'))?.[1];
    expect(nights).toBeTruthy();
    expect(note).toContain(`three nights of sleep at ${nights} h.`);
  });
});

describe('the way into the repository', () => {
  it('gives the number of files that are there (npm run saiz-repo)', () => {
    const { file, size } = gate.report.readme;
    const files = [...size.app, ...size.tests, ...size.tools].flatMap((folder) =>
      readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => join(e.parentPath, e.name)),
    );
    expect(countFiles(files).app).toBeGreaterThan(100);
    expect(between(readFileSync(file, 'utf8'), size.start, size.end)).toBe(sizeSentence(countFiles(files)));
  });

  it('describes each tool folder in alat/README.md', () => {
    const folders = readdirSync('alat', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    const text = readFileSync('alat/README.md', 'utf8');
    expect(folders.length).toBeGreaterThan(5);
    expect(folders.filter((name) => !text.includes(`alat/${name}/`))).toEqual([]);
  });

  it.each([['README.md', 5], ['alat/README.md', 5], ['NOTES.md', 5], ['docs/PARITY.md', 3]] as const)('has no dead link to a file in %s', (file, moreThan) => {
    const text = readFileSync(file, 'utf8');
    const links = [...text.matchAll(/\]\(([^)#\s]+)|(?:href|src)="([^"#]+)/g)].map((m) => (m[1] ?? m[2])!).filter((to) => !/^[a-z]+:/.test(to));
    expect(links.length).toBeGreaterThan(moreThan);
    expect(links.filter((to) => !existsSync(join(dirname(file), to)))).toEqual([]);
  });
});
