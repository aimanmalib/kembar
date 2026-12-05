#!/usr/bin/env node
// Capture-list CLI. Usage:
//   node alat/shotlist/cli.ts [checklist.json] [--out path.md] [--prefix clone-keep]
// Prints the Telegram messages (separated by a line of dashes) and writes the
// Markdown list (default: dalaman/SENARAI-TANGKAP.md, ignored by git).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DOC, loadConfig, loadDoc } from '../pariti/io.ts';
import { buildShots, formatMarkdown, formatTelegram } from './shotlist.ts';
import type { ShotlistConfig } from './shotlist.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

function flag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const value = args[at + 1];
  args.splice(at, 2);
  return value;
}

function main(argv: string[]): number {
  const args = [...argv];
  const config = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8')) as ShotlistConfig;
  const out = flag(args, '--out') ?? config.markdownOut;
  const prefix = flag(args, '--prefix');
  if (prefix) config.prefix = prefix;
  const parity = loadConfig();
  const input = args[0] ?? DEFAULT_DOC;
  const { doc, errors } = loadDoc(input, parity);
  if (!doc) {
    for (const e of errors) console.error(e);
    return 1;
  }
  const shots = buildShots(doc, parity, config);
  console.log(formatTelegram(shots, config, parity.defaultState).join('\n-----\n'));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, formatMarkdown(shots, doc.sumber, config));
  console.error(`wrote ${out} (${shots.length} files)`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
