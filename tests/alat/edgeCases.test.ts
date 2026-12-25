// docs/EDGE-CASES.md names a test for every case. A test that is renamed,
// moved or removed fails here until the page says the same.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync('docs/EDGE-CASES.md', 'utf8');
const KINDS = ['Loading', 'Empty', 'Errors', 'Storage', 'Keyboard', 'Phone and pointer', 'Motion'];

type Case = { kind: string; what: string; behaviour: string; tests: { file: string; link: string; name: string }[] };

/** The rows of every three-column table, without the two header lines. */
function casesOf(text: string): Case[] {
  return text.split(/^## /m).slice(1).flatMap((section) => {
    const [kind = '', ...lines] = section.split('\n');
    return lines
      .filter((line) => line.startsWith('|'))
      .slice(2)
      .map((line) => {
        const [what = '', behaviour = '', proof = ''] = line.split('|').slice(1, -1).map((cell) => cell.trim());
        const tests = proof.split('<br>').map((part) => {
          const [, file = '', link = '', name = ''] = /^\[`([^`]+)`\]\(([^)]+)\): `([^`]+)`$/.exec(part) ?? [];
          return { file, link, name };
        });
        return { kind, what, behaviour, tests };
      });
  });
}

/** Names of the tests a file runs; a skipped or commented-out test is not one. */
function namesIn(file: string): string[] {
  if (!/^(e2e|tests)\/.+\.(spec|test)\.ts$/.test(file) || !existsSync(file)) return [];
  return [...readFileSync(file, 'utf8').matchAll(/^[ \t]*(?:test|it)\((['"`])(.+?)\1,/gm)].map((m) => m[2]!);
}

/** What is wrong with the tests the page names; empty when each exists once. */
const broken = (cases: Case[]) =>
  cases.flatMap(({ what, tests }) =>
    tests
      .filter(({ file, link, name }) => link !== `../${file}` || namesIn(file).filter((n) => n === name).length !== 1)
      .map(({ file, name }) => `${what}: ${file} has no test "${name}"`),
  );

describe('the edge-case page', () => {
  const cases = casesOf(page);

  it('covers every kind of case and counts them right', () => {
    expect([...new Set(cases.map((c) => c.kind))]).toEqual(KINDS);
    expect(cases.length).toBeGreaterThanOrEqual(25);
    expect(new Set(cases.map((c) => c.what)).size).toBe(cases.length);
    for (const c of cases) expect(c.what && c.behaviour, c.what).toBeTruthy();
    expect(/^(\d+) cases/m.exec(page)?.[1]).toBe(String(cases.length));
    expect(/\[(\d+) edge cases\]\(docs\/EDGE-CASES\.md\)/.exec(readFileSync('README.md', 'utf8'))?.[1]).toBe(String(cases.length));
  });

  it('names only tests that exist, in the file it links to', () => {
    expect(broken(cases)).toEqual([]);
  });

  it('notices a renamed test, a wrong file and a row without a test', () => {
    const [first] = cases;
    const { file, name } = first!.tests[0]!;
    const changed = (from: string, to: string) => broken(casesOf(page.replace(from, to)));
    expect(changed(name, `${name}!`)).toHaveLength(1);
    expect(changed(`[\`${file}\`]`, '[`e2e/smoke.spec.ts`]')).toHaveLength(1);
    expect(changed(`[\`${file}\`](../${file}): \`${name}\``, 'soon')).toHaveLength(1);
  });
});
