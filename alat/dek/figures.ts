// The six diagrams of the Round 1 deck (ADR 0036). Everything countable is
// read from the source here, so a diagram cannot disagree with the code.
import { readFileSync } from 'node:fs';
import { dragStates, edgeCases, visualSystem } from './look.ts';
import { componentTree, routesAndModel, stateFlow } from './structure.ts';
import { readTokens } from './svg.ts';

export type Words = {
  states: Record<string, { color: string; label: string }>;
  tree: { name: string; file: string; parent?: string; state: string }[];
  routes: Record<string, string>;
  tokens: [string, string][];
  type: [string, string][];
  screens: { width: number; height: number; note: string }[];
  edges: [string, string, string][];
  keys: [string, string][];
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
  app: string;
  model: string;
  ops: string;
  dbVersion: number;
};

const read = (file: string) => readFileSync(file, 'utf8');

/** Reads the sources, from the repository root. */
export function loadInput(): Input {
  const version = /DB_VERSION = (\d+)/.exec(read('src/store/db.ts'))?.[1];
  if (!version) throw new Error('dek: DB_VERSION not found in db.ts');
  return {
    words: JSON.parse(read('deck/rajah.json')) as Words,
    tokens: readTokens(read('src/styles/tokens.css')),
    layout: JSON.parse(read('src/data/layout.json')) as Input['layout'],
    shortcuts: JSON.parse(read('src/data/shortcuts.json')) as Input['shortcuts'],
    app: read('src/App.tsx'),
    model: read('src/store/model.ts'),
    ops: read('src/store/ops.ts'),
    dbVersion: Number(version),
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
  };
}
