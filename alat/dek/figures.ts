// The diagrams of the Round 1 deck (ADR 0036). Everything countable is read
// from the source here, so a diagram cannot disagree with the code.
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { cover } from './cover.ts';
import { dragStates, edgeCases, visualSystem } from './look.ts';
import { readParts } from './parts.ts';
import { planTable } from './plan.ts';
import { proofCards } from './proof.ts';
import { rulesPicture } from './rules.ts';
import type { Marks } from './rules.ts';
import { componentTree, routesAndModel, stateFlow } from './structure.ts';
import { readTokens } from './svg.ts';
import { verification } from './verify.ts';
import { siteBase } from '../tangkap/plan.ts';
import type { CaptureConfig } from '../tangkap/plan.ts';

export type Words = {
  states: Record<string, { color: string; label: string }>;
  tree: { name: string; file: string; parent?: string }[];
  routes: Record<string, string>;
  /** Routes the diagram leaves out, with the reason. */
  aside: Record<string, string>;
  tokens: [string, string][];
  type: [string, string][];
  screens: { width: number; height: number; note: string }[];
  edges: [string, string, string][];
  keys: [string, string][];
  /** The drill on the verification slide: a label for each picture, and what an edge is. */
  drill: { above: string; below: string; edge: string[] };
  /** Undo with two tabs: heading, columns, rows and the message. */
  undo: { title: string; columns: string[]; rows: string[][]; message: string };
  /** The 72-hour plan, the same table as docs/FINALE.md. */
  plan: { columns: string[]; rows: string[][] };
  /** The projects on the proof slide. */
  proof: { name: string; commits: string; sentence: string; result?: string }[];
  /** The results on the cover. */
  cover: string[];
  /** Rules of the target: a short name and one sentence. */
  rules: [string, string][];
};

export type Input = {
  words: Words;
  tokens: Record<string, string>;
  layout: {
    compactMaxWidth: number;
    railMaxWidth: number;
    card: { width: number; gutter: number };
    compact: { columns: number; gutter: number };
    drag: { thresholdPx: number };
  };
  shortcuts: { groups: { shortcuts: { id: string; keys: string[][] }[] }[] };
  /** Component name → its source; a box for two components has both. */
  components: Record<string, string>;
  app: string;
  model: string;
  ops: string;
  dbVersion: number;
  /** The visual drill, reference and rebuild in one PNG. */
  drill: Buffer;
  /** The four numbers of the verification slide, from deck/kandungan.json. */
  numbers: { nilai: string; label: string }[];
  /** Project name → picture of its live site. */
  proof: Record<string, Buffer>;
  /** The README pictures of the clone, and its address. */
  desktop: Buffer;
  phone: Buffer;
  site: string;
  /** The picture for the rules, with the measured place of each one. */
  rules: Marks & { png: Buffer };
};

const read = (file: string) => readFileSync(file, 'utf8');

/** Reads the sources, from the repository root. */
export function loadInput(): Input {
  const version = /DB_VERSION = (\d+)/.exec(read('src/store/db.ts'))?.[1];
  if (!version) throw new Error('dek: DB_VERSION not found in db.ts');
  const { states, parts } = readParts();
  const chosen = JSON.parse(read('deck/rajah.json')) as Omit<Words, 'states' | 'tree'> & { tree: string[] };
  // A box may hold two components; the first one places it.
  const tree = chosen.tree.map((name) => {
    const part = parts.find((p) => p.name === name.split(', ')[0]);
    if (!part) throw new Error(`dek: ${name} is not in src/data/parts.json`);
    return { name, file: part.file, ...(part.in[0] ? { parent: part.in[0] } : {}) };
  });
  const words: Words = { ...chosen, states, tree };
  const source = (n: Words['tree'][number]) => n.name.split(', ').map((part) => read(`${dirname(n.file)}/${part}.tsx`)).join('\n');
  return {
    words,
    components: Object.fromEntries(words.tree.map((n) => [n.name, source(n)])),
    tokens: readTokens(read('src/styles/tokens.css')),
    layout: JSON.parse(read('src/data/layout.json')) as Input['layout'],
    shortcuts: JSON.parse(read('src/data/shortcuts.json')) as Input['shortcuts'],
    app: read('src/App.tsx'),
    model: read('src/store/model.ts'),
    ops: read('src/store/ops.ts'),
    dbVersion: Number(version),
    drill: readFileSync('docs/images/drill-side-by-side.png'),
    numbers: (JSON.parse(read('deck/kandungan.json')) as { slaid: { angka?: Input['numbers'] }[] }).slaid.flatMap((s) => s.angka ?? []),
    proof: Object.fromEntries(words.proof.map(({ name }) => [name, readFileSync(`deck/img/proof-${name.toLowerCase()}.png`)])),
    desktop: readFileSync('docs/images/screenshot-desktop.png'),
    phone: readFileSync('docs/images/screenshot-mobile.png'),
    site: new URL(siteBase(JSON.parse(read('alat/tangkap/config.json')) as CaptureConfig)).host,
    rules: { png: readFileSync('deck/img/rules.png'), ...(JSON.parse(read('deck/img/rules.json')) as Marks) },
  };
}

/** File name in deck/img → SVG. */
export function figures(input: Input): Record<string, string> {
  return {
    'component-tree.svg': componentTree(input),
    'routes-model.svg': routesAndModel(input),
    'visual-system.svg': visualSystem(input),
    'state-flow.svg': stateFlow(input),
    'drag-states.svg': dragStates(input),
    'edge-cases.svg': edgeCases(input),
    'plan-72h.svg': planTable(input),
    'cover.svg': cover(input),
    'rules.svg': rulesPicture(input),
    'proof-cards.svg': proofCards(input),
    'verification.svg': verification(input),
  };
}
