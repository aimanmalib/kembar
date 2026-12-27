#!/usr/bin/env node
// Side-by-side review of OUR captures against the owner's LOCAL reference captures.
// Usage: node alat/sebelah/cli.ts <reference-folder> [--ours laporan/kita] [--out laporan/sebelah] [--doc alat/pariti/latihan.json]
//        … --ukur [--json laporan/sebelah.json] measures the pairs instead of building the page (ADR 0049).
//        … --repo <folder> --doc <checklist> works on another clone; relative paths then start in that folder (ADR 0055).
// The reference folder must be outside the repo or git-ignored, because it holds third-party images (one exception: guard.ts); so must the output folder.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadDoc } from '../pariti/io.ts';
import { KIT, takeDoc, takeFlag, takeRepo } from '../repo.ts';
import { assertPrivate, assertReference } from './guard.ts';
import { renderSebelah } from './html.ts';
import { pairShots } from './pair.ts';
import type { SebelahConfig } from './pair.ts';
import { measureFolders, summary } from './ukur.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

export function main(argv: string[]): number {
  const args = [...argv];
  let root: string;
  let docPath: string;
  try {
    root = takeRepo(args);
    docPath = takeDoc(args, root);
  } catch (error) {
    console.error(`sebelah: ${(error as Error).message}`);
    return 2;
  }
  const config = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8')) as SebelahConfig;
  const oursDir = resolve(root, takeFlag(args, '--ours') ?? config.oursDir);
  const outDir = resolve(root, takeFlag(args, '--out') ?? config.outDir);
  const numbersPath = resolve(root, takeFlag(args, '--json') ?? config.numbersFile);
  const measuring = args.includes('--ukur');
  const refArg = args.find((a) => !a.startsWith('--'));
  if (!refArg) {
    console.error('usage: node alat/sebelah/cli.ts <reference-folder> [--ours DIR] [--out DIR] [--doc FILE] [--ukur [--json FILE]] [--repo DIR]');
    return 2;
  }
  const refDir = resolve(root, refArg);
  try {
    // The openly licensed folder is the kit's own; in another clone every reference stays out of git.
    assertReference(root, refDir, root === KIT ? config.openLicenceReferences : []);
    if (!measuring) assertPrivate(root, outDir, 'output folder');
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  if (!existsSync(refDir) || !existsSync(oursDir)) {
    console.error(`sebelah: missing folder ${existsSync(refDir) ? oursDir : refDir}`);
    return 1;
  }
  const { doc, errors } = loadDoc(docPath, loadConfig());
  if (!doc) {
    for (const e of errors) console.error(e);
    return 1;
  }
  if (measuring) {
    try {
      const report = measureFolders(oursDir, refDir, doc, config, new Date().toISOString());
      writeFileSync(numbersPath, `${JSON.stringify(report, null, 2)}\n`);
      console.log(`${summary(report)}\nsebelah: numbers -> ${numbersPath}`);
      return 0;
    } catch (error) {
      console.error(`sebelah: ${(error as Error).message}`);
      return 1;
    }
  }
  const pairs = pairShots(readdirSync(oursDir), readdirSync(refDir), doc, config);
  mkdirSync(join(outDir, 'kita'), { recursive: true });
  mkdirSync(join(outDir, 'rujukan'), { recursive: true });
  for (const p of pairs) {
    copyFileSync(join(oursDir, p.ours), join(outDir, 'kita', p.ours));
    for (const r of p.references) copyFileSync(join(refDir, r), join(outDir, 'rujukan', r));
  }
  writeFileSync(join(outDir, 'index.html'), renderSebelah(pairs, config, new Date().toISOString()));
  const compared = pairs.filter((p) => p.references.length > 0).length;
  console.log(`sebelah: ${pairs.length} captures, ${compared} with a reference -> ${join(outDir, 'index.html')}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
