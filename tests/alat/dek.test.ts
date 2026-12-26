// Deck diagrams (ADR 0036): drawn from the source, current, and pointing at
// files and tests that exist.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { figures, loadInput } from '../../alat/dek/figures.ts';
import { gridAt } from '../../alat/dek/look.ts';
import { readOps, readRoutes, readStates, readType } from '../../alat/dek/structure.ts';
import { planTable } from '../../alat/dek/plan.ts';
import { readTokens, text } from '../../alat/dek/svg.ts';

const input = loadInput();

describe('deck diagrams', () => {
  it('are the ones the current source gives (npm run rajah after a change)', () => {
    const drawn = figures(input);
    expect(readdirSync('deck/img').filter((f) => f.endsWith('.svg')).sort()).toEqual(Object.keys(drawn).sort());
    for (const [name, svg] of Object.entries(drawn)) {
      expect(readFileSync(`deck/img/${name}`, 'utf8') === svg, `deck/img/${name} is out of date`).toBe(true);
    }
  });

  it('name components, files and tests that exist', () => {
    for (const { name, file } of input.words.tree) {
      expect(existsSync(file), file).toBe(true);
      for (const part of name.split(', ')) expect(readFileSync(`${file.slice(0, file.lastIndexOf('/'))}/${part}.tsx`, 'utf8')).toContain(`function ${part}`);
    }
    for (const [, , spec] of input.words.edges) expect(existsSync(spec), spec).toBe(true);
  });

  it('leave out only routes that exist', () => {
    for (const path of Object.keys(input.words.aside)) expect(readRoutes(input.app)).toContain(path);
  });

  it('refuse text too small to read on a slide', () => {
    expect(() => text(0, 0, 'tiny', { size: 24 })).toThrow('tiny');
  });

  it('stop on a route, token or type the source does not have', () => {
    const routes = { ...input.words.routes };
    delete routes['/trash'];
    expect(() => figures({ ...input, words: { ...input.words, routes } })).toThrow('/trash');
    expect(() => figures({ ...input, words: { ...input.words, aside: {} } })).toThrow('/about');
    const tokens = { ...input.tokens };
    delete tokens['--k-focus'];
    expect(() => figures({ ...input, tokens })).toThrow('--k-focus');
    expect(() => readType(input.model, 'Missing')).toThrow('Missing');
  });
});

describe('72-hour plan', () => {
  it('is the same table in docs/FINALE.md and on the slide', () => {
    const { columns, rows } = input.words.plan;
    const table = [columns, columns.map(() => '---'), ...rows];
    const page = readFileSync('docs/FINALE.md', 'utf8').split('\n').filter((l) => l.startsWith('|'));
    expect(page.map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))).toEqual(table);
  });

  it('refuses a row without all its cells, or more text than the slide holds', () => {
    const withRows = (rows: string[][]) => planTable({ ...input, words: { ...input.words, plan: { ...input.words.plan, rows } } });
    expect(() => withRows([['0 to 2', 'Captures', 'Deploy']])).toThrow('needs 4 cells');
    expect(() => withRows(Array.from({ length: 20 }, () => ['0', 'a', 'b', 'c']))).toThrow('too tall');
  });
});

describe('component tree', () => {
  it('takes the state a component reads from its code', () => {
    expect(readStates("const open = useStore(helpStore, (s) => s.open);")).toEqual(['store']);
    expect(readStates('const { pathname } = useLocation(); const n = useNotes((s) => s.status); const p = usePrefs();')).toEqual(['address', 'store', 'prefs']);
    expect(readStates('const last = useDraftSaving(value, start);')).toEqual(['draft']);
    expect(readStates('actions().togglePin(id); const [open, setOpen] = useState(false);')).toEqual(['none']);
  });

  it('stops when a parent does not render the child drawn under it', () => {
    const tree = input.words.tree.map((n) => (n.name === 'NoteCard' ? { ...n, parent: 'Header' } : n));
    expect(() => figures({ ...input, words: { ...input.words, tree } })).toThrow('Header does not render NoteCard');
  });
});

describe('source readers', () => {
  it('read routes without the catch-all', () => {
    expect(readRoutes('<Route index element={a} /><Route path="x/:id" element={b} /><Route path="*" element={a} />')).toEqual(['/', '/x/:id']);
  });

  it('read fields and leave comments and "| undefined" out', () => {
    expect(readType('export type A = {\n  a: string;\n  /** b: no */\n  b?: B[] | undefined;\n  c: string | null;\n};', 'A')).toEqual([
      ['a', 'string'],
      ['b?', 'B[]'],
      ['c', 'string | null'],
    ]);
  });

  it('read operation names and resolve tokens of the light theme only', () => {
    expect(readOps("export type Op =\n  | { type: 'one' }\n  | { type: 'two' };\n\ntype: 'three'")).toEqual(['one', 'two']);
    expect(readTokens(":root { --a: 1px; --b: var(--a) 2px; } :root[data-theme='dark'] { --a: 9px; }")).toEqual({ '--a': '1px', '--b': '1px 2px' });
  });

  it('lay out each width as the app does', () => {
    const settings = { tokens: { '--k-rail-w': '80px', '--k-drawer-w': '280px', '--k-page-pad': '32px 16px 64px', '--k-page-pad-compact': '16px 8px 64px' }, layout: { ...input.layout, compactMaxWidth: 600, railMaxWidth: 1024, card: { width: 240, gutter: 16 }, compact: { columns: 2, gutter: 8 } } };
    expect([1440, 1024, 768, 390].map((w) => gridAt(w, settings).grid.columns)).toEqual([4, 3, 2, 2]);
  });
});
