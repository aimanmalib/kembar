// Deck diagrams about structure: component tree, routes with the data model,
// and the path of a change through storage. Names come from the source files.
import { box, figure, H, line, pick, text, W } from './svg.ts';
import type { Input } from './figures.ts';

/** What in a component's file shows that it reads a kind of state (a key of `states`). */
const READS: Record<string, RegExp> = {
  address: /\buse(?:Location|Params|SearchParams)\(|<NavLink\b/,
  store: /\buse(?:Notes|Selection|Store)\(/,
  prefs: /\busePrefs\(/,
  draft: /\buseDraftSaving\(/,
};

/** The kinds of state a component file reads; `none` when it only has props and short-lived state. */
export function readStates(source: string): string[] {
  const found = Object.keys(READS).filter((k) => (READS[k] as RegExp).test(source));
  return found.length ? found : ['none'];
}

/** The component tree, left to right; the colours of a box say which state it reads. */
export function componentTree({ words, tokens, components }: Input): string {
  const { tree, states } = words;
  const stroke = pick(tokens, '--k-muted');
  const kids = (name: string) => tree.filter((n) => n.parent === name);
  const boxW = 320;
  const boxH = 72;
  const colW = 354;
  const at = new Map<string, { x: number; y: number }>();
  let row = 0;
  const leaves = tree.filter((n) => kids(n.name).length === 0).length;
  const step = (H - 20) / leaves;
  const put = (name: string, depth: number): number => {
    const ys = kids(name).map((k) => put(k.name, depth + 1));
    const y = ys.length ? ((ys[0] as number) + (ys.at(-1) as number)) / 2 : 16 + row++ * step;
    at.set(name, { x: 21 + depth * colW, y });
    return y;
  };
  const root = tree.find((n) => !n.parent);
  if (!root) throw new Error('dek: the component tree has no root');
  put(root.name, 0);
  const fillOf = (key: string) => {
    const state = states[key];
    if (!state) throw new Error(`dek: unknown state ${key}`);
    return pick(tokens, state.color === 'default' ? '--k-bg' : `--k-note-${state.color}`);
  };
  const parts: string[] = [];
  for (const n of tree) {
    const parent = tree.find((p) => p.name === n.parent);
    if (!parent) continue;
    for (const part of n.name.split(', ')) {
      if (!new RegExp(`<${part}\\b`).test(components[parent.name] ?? '')) throw new Error(`dek: ${parent.name} does not render ${part}`);
    }
    const { x, y } = at.get(n.name) as { x: number; y: number };
    const from = at.get(parent.name) as { x: number; y: number };
    const mid = x - (colW - boxW) / 2;
    parts.push(line([[from.x + boxW, from.y + boxH / 2], [mid, from.y + boxH / 2], [mid, y + boxH / 2], [x, y + boxH / 2]], stroke));
  }
  tree.forEach((n, i) => {
    const { x, y } = at.get(n.name) as { x: number; y: number };
    const reads = readStates(components[n.name] ?? '');
    const band = boxW / reads.length;
    parts.push(`<clipPath id="c${i}"><rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="10"/></clipPath><g clip-path="url(#c${i})">`);
    reads.forEach((key, k) => parts.push(box(x + k * band, y, band, boxH, { fill: fillOf(key), radius: 0 })));
    parts.push('</g>', box(x, y, boxW, boxH, { stroke }));
    parts.push(text(x + 12, y + 31, n.name, { bold: true }), text(x + 12, y + 60, n.file, { size: 25 }));
  });
  parts.push(text(729, 568, 'Colours: the state a component reads', { bold: true }));
  Object.entries(states).forEach(([key, s], i) => {
    const x = 729 + Math.floor(i / 3) * 340;
    const y = 596 + (i % 3) * 54;
    parts.push(box(x, y, 44, 32, { fill: fillOf(key), stroke, radius: 6 }), text(x + 58, y + 26, s.label, { size: 26 }));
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
    parts.push(text(x, y, s, { size: 34, bold: true }), text(x + w, y, file, { size: 25, fill: muted, anchor: 'end' }));
  head(24, 46, 'Routes', 'src/App.tsx', 666);
  readRoutes(app).filter((path) => !words.aside[path]).forEach((path, i) => {
    const what = words.routes[path];
    if (!what) throw new Error(`dek: route ${path} has no description in deck/rajah.json`);
    const y = 104 + i * 54;
    parts.push(line([[24, y - 37], [690, y - 37]], line_), text(24, y, path, { bold: true }), text(250, y, what));
  });
  const typed = (name: string, x: number, y: number, w: number, step: number) => {
    const fields = readType(model, name);
    parts.push(box(x, y, w, 76 + fields.length * step, { stroke: muted }), text(x + 24, y + 48, name, { size: 32, bold: true }));
    fields.forEach(([field, type], i) => {
      const at = y + 48 + (i + 1) * step;
      parts.push(text(x + 24, at, field), text(x + 250, at, type, { fill: blue }));
    });
  };
  typed('Label', 24, 414, 666, 46);
  parts.push(text(24, 640, 'body is text, or a list of { id, text, checked }.'));
  parts.push(text(24, 690, 'Picture bytes are stored apart from the note.'));
  parts.push(text(24, 740, 'Reload and Back work on every route.'));
  head(734, 46, 'Data model', 'src/store/model.ts', 666);
  typed('Note', 734, 62, 666, 46);
  return figure('Routes and data model', tokens, parts);
}

/** The operation names of ops.ts, in source order. */
export function readOps(source: string): string[] {
  const block = /export type Op =([\s\S]*?);\n\n/.exec(source)?.[1] ?? '';
  return [...block.matchAll(/type: '(\w+)'/g)].map((m) => m[1] as string);
}

export function stateFlow({ words, tokens, ops, dbVersion }: Input): string {
  const ink = pick(tokens, '--k-muted');
  const c = (name: string) => pick(tokens, `--k-note-${name}`);
  const parts: string[] = [];
  const node = (x: number, y: number, h: number, fill: string, title: string, lines: string[]) => {
    parts.push(box(x, y, 400, h, { fill, stroke: ink }), text(x + 24, y + 44, title, { size: 32, bold: true }));
    lines.forEach((l, i) => parts.push(text(x + 24, y + 84 + i * 36, l)));
  };
  const col = [24, 512, W - 424] as const;
  const names = readOps(ops);
  node(col[0], 24, 176, c('yellow'), 'One operation', [`${names.slice(0, 3).join(', ')},`, `${names.slice(3).join(' or ')}`, 'keeps before and after']);
  node(col[1], 24, 176, c('blue'), 'apply( )', ['a pure function gives', 'the next snapshot of', 'notes and labels']);
  node(col[2], 24, 176, pick(tokens, '--k-bg'), 'The page', ['React reads the snapshot', 'from one Zustand store', 'and draws it']);
  node(col[0], 264, 142, c('yellow'), 'invert( )', ['turns an operation round:', 'that is Undo and Redo']);
  node(col[1], 264, 142, c('green'), 'IndexedDB', ['one transaction writes', 'notes and operation log']);
  node(col[2], 264, 142, pick(tokens, '--k-bg'), 'BroadcastChannel', ['tells other tabs to read', 'storage again']);
  parts.push(line([[424, 112], [506, 112]], ink, true), line([[912, 112], [994, 112]], ink, true));
  parts.push(line([[712, 200], [712, 258]], ink, true), line([[912, 335], [994, 335]], ink, true));
  parts.push(line([[160, 200], [160, 258]], ink, true), line([[280, 264], [280, 206]], ink, true));
  const facts: [string, string][] = [
    ['Upgrades', `The schema is at version ${dbVersion} and upgrades step by step.`],
    ['Two tabs', 'An open editor writes only the fields it changed.'],
    ['No storage', 'The app runs from memory and says so.'],
    ['Bulk actions', 'A batch is one operation and one undo step.'],
  ];
  facts.forEach(([k, l], i) => {
    const y = 478 + i * 84;
    parts.push(text(24, y, k, { bold: true }), text(24, y + 36, l, { size: 26 }));
  });
  // What each note must look like after undo, with two tabs open.
  const left = 730;
  const places = [left, left + 150, left + 275, left + 415];
  parts.push(text(left, 478, words.undo.title, { size: 32, bold: true }));
  words.undo.columns.forEach((s, i) => parts.push(text(places[i] as number, 526, s, { size: 26, fill: ink })));
  words.undo.rows.forEach((row, n) => {
    const y = 544 + n * 60;
    parts.push(line([[left, y], [W - 24, y]], pick(tokens, '--k-line')));
    row.forEach((s, i) => {
      const color = i > 0 && i < 3 ? tokens[`--k-note-${s}`] : undefined;
      if (color) parts.push(box((places[i] as number) - 10, y + 10, 112, 42, { fill: color, radius: 8 }));
      parts.push(text(places[i] as number, y + 40, s, { size: 26, bold: i === 0 }));
    });
  });
  parts.push(text(left, 768, words.undo.message, { size: 26, fill: ink }));
  return figure('State and persistence', tokens, parts);
}
