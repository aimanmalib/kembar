#!/usr/bin/env node
// Parity kit CLI. Usage:
//   node alat/pariti/cli.ts validate [checklist.json]
//   node alat/pariti/cli.ts score    [checklist.json]
//   node alat/pariti/cli.ts import   <pasted.txt> [--viewport desktop,mobile] [--source name]
//   node alat/pariti/cli.ts board    [checklist.json] <out.html>
// The checklist defaults to alat/pariti/latihan.json.

import { readFileSync, writeFileSync } from 'node:fs';
import { importText } from './import.ts';
import { renderBoard } from './papan.ts';
import { loadConfig, loadDoc, DEFAULT_DOC } from './io.ts';
import { score } from './score.ts';

function flag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const value = args[at + 1];
  args.splice(at, 2);
  return value;
}

function main(argv: string[]): number {
  const [command, ...rest] = argv;
  const config = loadConfig();
  switch (command) {
    case 'validate': {
      const { errors } = loadDoc(rest[0] ?? DEFAULT_DOC, config);
      for (const e of errors) console.error(e);
      if (errors.length === 0) console.log('valid');
      return errors.length === 0 ? 0 : 1;
    }
    case 'score': {
      const { doc, errors } = loadDoc(rest[0] ?? DEFAULT_DOC, config);
      if (errors.length > 0 || !doc) {
        for (const e of errors) console.error(e);
        return 1;
      }
      console.log(JSON.stringify(score(doc, config), null, 2));
      return 0;
    }
    case 'import': {
      const viewport = flag(rest, '--viewport');
      const source = flag(rest, '--source');
      const file = rest[0];
      if (!file) {
        console.error('import: missing input text file');
        return 2;
      }
      const items = importText(readFileSync(file, 'utf8'), config, viewport ? { viewport: viewport.split(',') } : {});
      console.log(JSON.stringify({ versi: 1, sumber: source ?? file, item: items }, null, 2));
      return items.length > 0 ? 0 : 1;
    }
    case 'board': {
      const out = rest.length > 1 ? rest[1] : rest[0];
      const input = rest.length > 1 ? rest[0] : DEFAULT_DOC;
      if (!out || !input) {
        console.error('board: missing output path');
        return 2;
      }
      const { doc, errors } = loadDoc(input, config);
      if (errors.length > 0 || !doc) {
        for (const e of errors) console.error(e);
        return 1;
      }
      writeFileSync(out, renderBoard(doc, config, new Date().toISOString()));
      console.log(out);
      return 0;
    }
    default:
      console.error('usage: cli.ts validate|score|import|board …');
      return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
