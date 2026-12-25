// Deck diagrams about structure: component tree, routes with the data model,
// and the path of a change through storage. Names come from the source files.
import { box, figure, line, pick, text, W } from './svg.ts';
import type { Input } from './figures.ts';

/** The component tree, left to right; a colour says where a component's state lives. */
export function componentTree({ words, tokens }: Input): string {
  const { tree, states } = words;
  const stroke = pick(tokens, '--k-muted');
  const kids = (name: string) => tree.filter((n) => n.parent === name);
  const boxW = 344;
  const boxH = 76;
  const colW = 392;
  const at = new Map<string, { x: number; y: number }>();
  let row = 0;
  const leaves = tree.filter((n) => kids(n.name).length === 0).length;
  const step = 860 / leaves;
  const put = (name: string, depth: number): number => {
    const ys = kids(name).map((k) => put(k.name, depth + 1));
    const y = ys.length ? ((ys[0] as number) + (ys.at(-1) as number)) / 2 : 20 + row++ * step;
    at.set(name, { x: 40 + depth * colW, y });
    return y;
  };
  const root = tree.find((n) => !n.parent);
  if (!root) throw new Error('dek: the component tree has no root');
  put(root.name, 0);
  const parts: string[] = [];
  for (const n of tree) {
    const { x, y } = at.get(n.name) as { x: number; y: number };
    const from = n.parent ? at.get(n.parent) : undefined;
    if (from) {
      const mid = x - (colW - boxW) / 2;
      parts.push(line([[from.x + boxW, from.y + boxH / 2], [mid, from.y + boxH / 2], [mid, y + boxH / 2], [x, y + boxH / 2]], stroke));
    }
  }
  for (const n of tree) {
    const { x, y } = at.get(n.name) as { x: number; y: number };
    const state = states[n.state];
    if (!state) throw new Error(`dek: unknown state ${n.state}`);
    const fill = state.color === 'default' ? pick(tokens, '--k-bg') : pick(tokens, `--k-note-${state.color}`);
    parts.push(box(x, y, boxW, boxH, { fill, stroke }));
    parts.push(text(x + 18, y + 34, n.name, { size: 30, bold: true }));
    parts.push(text(x + 18, y + 64, n.file, { size: 24 }));
  }
  parts.push(text(824, 620, 'Where its state lives', { bold: true }));
  Object.values(states).forEach((s, i) => {
    const y = 646 + i * 46;
    const fill = s.color === 'default' ? pick(tokens, '--k-bg') : pick(tokens, `--k-note-${s.color}`);
    parts.push(box(824, y, 44, 32, { fill, stroke, radius: 6 }), text(884, y + 27, s.label, { size: 28 }));
  });
  return figure('Component tree', tokens, parts);
}

/** Field names and types of `export type <name> = { … }`. */
export function readType(source: string, name: string): [string, string][] {
  const plain = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = new RegExp(`export type ${name} = \\{([\\s\\S]*?)\\};`).exec(plain)?.[1];
  if (!body) throw new Error(`dek: type ${name} not found in model.ts`);
  return [...body.matchAll(/(\w+\??):\s*([^;]+?)(?:\s*\|\s*undefined)?(?:;|\s*$)/g)].map((m) => [m[1] as string, m[2] as string]);
}

/** The addresses App.tsx declares, without the catch-all. */
export function readRoutes(source: string): string[] {
  return [...source.matchAll(/<Route (index|path="([^"]+)")/g)].flatMap((m) => (m[1] === 'index' ? ['/'] : m[2] === '*' ? [] : [`/${m[2]}`]));
}

export function routesAndModel({ words, tokens, app, model }: Input): string {
  const line_ = pick(tokens, '--k-line');
  const muted = pick(tokens, '--k-muted');
  const blue = pick(tokens, '--k-focus');
  const parts: string[] = [];
  const head = (x: number, y: number, s: string, file: string, w: number) =>
    parts.push(text(x, y, s, { size: 36, bold: true }), text(x + w, y, file, { size: 26, fill: muted, anchor: 'end' }));
  head(40, 64, 'Routes', 'src/App.tsx', 700);
  readRoutes(app).forEach((path, i) => {
    const what = words.routes[path];
    if (!what) throw new Error(`dek: route ${path} has no description in deck/rajah.json`);
    const y = 124 + i * 58;
    parts.push(line([[40, y - 40], [740, y - 40]], line_), text(40, y, path, { bold: true }), text(300, y, what));
  });
  const typed = (name: string, x: number, y: number, w: number, step: number) => {
    const fields = readType(model, name);
    parts.push(box(x, y, w, 76 + fields.length * step, { stroke: muted }), text(x + 24, y + 48, name, { size: 34, bold: true }));
    fields.forEach(([field, type], i) => {
      const at = y + 48 + (i + 1) * step;
      parts.push(text(x + 24, at, field), text(x + 250, at, type, { fill: blue }));
    });
  };
  typed('Label', 40, 510, 700, 46);
  parts.push(text(40, 750, 'body is text, or a list of { id, text, checked }.'));
  parts.push(text(40, 798, 'Picture bytes are stored apart from the note.'));
  parts.push(text(40, 846, 'Reload and Back work on every route.'));
  head(820, 64, 'Data model', 'src/store/model.ts', 740);
  typed('Note', 820, 84, 740, 47.5);
  return figure('Routes and data model', tokens, parts);
}

/** The operation names of ops.ts, in source order. */
export function readOps(source: string): string[] {
  const block = /export type Op =([\s\S]*?);\n\n/.exec(source)?.[1] ?? '';
  return [...block.matchAll(/type: '(\w+)'/g)].map((m) => m[1] as string);
}

export function stateFlow({ tokens, ops, dbVersion }: Input): string {
  const ink = pick(tokens, '--k-muted');
  const c = (name: string) => pick(tokens, `--k-note-${name}`);
  const parts: string[] = [];
  const node = (x: number, y: number, h: number, fill: string, title: string, lines: string[]) => {
    parts.push(box(x, y, 440, h, { fill, stroke: ink }), text(x + 24, y + 48, title, { size: 34, bold: true }));
    lines.forEach((l, i) => parts.push(text(x + 24, y + 92 + i * 38, l, { size: 28 })));
  };
  const col = [40, 580, W - 480] as const;
  const names = readOps(ops);
  node(col[0], 60, 220, c('yellow'), 'One operation', [`${names.slice(0, 3).join(', ')},`, `${names.slice(3).join(' or ')}`, 'keeps before and after']);
  node(col[1], 60, 220, c('blue'), 'apply( )', ['a pure function gives', 'the next snapshot of', 'notes and labels']);
  node(col[2], 60, 220, pick(tokens, '--k-bg'), 'The page', ['React reads the snapshot', 'from one Zustand store', 'and draws it']);
  node(col[0], 350, 182, c('yellow'), 'invert( )', ['turns an operation round:', 'that is Undo and Redo']);
  node(col[1], 350, 182, c('green'), 'IndexedDB', ['one transaction writes', 'notes and operation log']);
  node(col[2], 350, 182, pick(tokens, '--k-bg'), 'BroadcastChannel', ['tells other tabs to read', 'storage again']);
  parts.push(line([[480, 170], [574, 170]], ink, true), line([[1020, 170], [1114, 170]], ink, true));
  parts.push(line([[800, 280], [800, 344]], ink, true), line([[1020, 441], [1114, 441]], ink, true));
  parts.push(line([[200, 280], [200, 344]], ink, true), line([[320, 350], [320, 286]], ink, true));
  const facts: [string, string][] = [
    ['Upgrades', `The schema is at version ${dbVersion} and upgrades step by step, so notes from an older build survive.`],
    ['Conflicts', 'The last write wins per note. An open draft writes only the fields it changed.'],
    ['No storage', 'If IndexedDB cannot open, the app runs from memory and says so.'],
    ['Bulk actions', 'A batch is one operation, so moving ten notes to Trash is one undo step.'],
  ];
  facts.forEach(([k, v], i) => {
    const y = 622 + i * 70;
    parts.push(line([[40, y - 46], [W - 40, y - 46]], pick(tokens, '--k-line')), text(40, y, k, { bold: true }), text(260, y, v));
  });
  return figure('State and persistence', tokens, parts);
}
