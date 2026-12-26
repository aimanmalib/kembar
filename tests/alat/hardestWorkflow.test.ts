// docs/HARDEST-WORKFLOW.md is the drag as a table of states. A renamed test or
// a changed limit fails here until the page says the same.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import layout from '../../src/data/layout.json' with { type: 'json' };
import { allNames, namesIn } from './testNames.ts';

const page = readFileSync('docs/HARDEST-WORKFLOW.md', 'utf8');
const names = allNames();
const STATES = ['Idle', 'Pressed', 'Held', 'Dragging'];
/** The one row without a test of its own: every other row starts with it. */
const PRESS = 'the tests below';

type Row = { state: string; event: string; next: string; result: string; proof: string };

const rowsOf = (text: string): Row[] =>
  text
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) => {
      const [state = '', event = '', , next = '', result = '', proof = ''] = line.split('|').slice(1, -1).map((c) => c.trim());
      return { state, event, next, result, proof };
    });

/** Rows whose tests do not each exist exactly once. */
const broken = (rows: Row[]) =>
  rows
    .filter(({ proof }, i) => !(i === 0 && proof === PRESS))
    .flatMap(({ state, event, proof }) =>
      proof
        .split('<br>')
        .map((part) => /^`([^`]+)`$/.exec(part)?.[1] ?? '')
        .filter((name) => names.filter((n) => n === name).length !== 1)
        .map((name) => `${state}, ${event}: no single test "${name}"`),
    );

/** The limits as the page must write them, from layout.json. */
const LIMITS = [
  `${layout.drag.thresholdPx} px to start`,
  `${layout.hold.ms} ms to hold`,
  `${layout.hold.slopPx} px of finger movement`,
  `a ${layout.drag.edge.zonePx} px zone`,
  `| ${layout.drag.thresholdPx} px or more |`,
  `| ${layout.hold.slopPx} px or more before ${layout.hold.ms} ms |`,
  `| ${layout.hold.ms} ms pass |`,
  `within ${layout.drag.edge.zonePx} px of the edge`,
];

describe('the hardest-workflow page', () => {
  const rows = rowsOf(page);

  it('uses only the four states, and has a row that starts from each', () => {
    const base = (state: string) => state.split(',')[0]!;
    expect([...new Set(rows.map((r) => base(r.state)))]).toEqual(expect.arrayContaining(STATES));
    for (const r of rows) {
      expect(STATES, r.event).toContain(base(r.state));
      expect(STATES, r.event).toContain(r.next);
      expect(r.event && r.result, r.state).toBeTruthy();
    }
  });

  it('names only tests that exist', () => {
    expect(broken(rows)).toEqual([]);
  });

  it('has a row for every test of a list that changes during a drag', () => {
    const file = 'e2e/drag-list-changes.spec.ts';
    expect(namesIn(file).length).toBeGreaterThan(0);
    for (const name of namesIn(file)) expect(page).toContain(`\`${name}\``);
  });

  it('gives the limits the app uses', () => {
    for (const limit of LIMITS) expect(page).toContain(limit);
  });

  it('notices a renamed test and a row without one', () => {
    const named = rows.flatMap((r) => [...r.proof.matchAll(/`([^`]+)`/g)].map((m) => m[1]!));
    for (const name of new Set(named)) {
      expect(broken(rowsOf(page.replaceAll(`\`${name}\``, `\`${name}!\``))), name).not.toEqual([]);
      expect(broken(rowsOf(page.replaceAll(`\`${name}\``, 'soon'))), name).not.toEqual([]);
    }
  });
});
