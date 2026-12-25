#!/usr/bin/env node
// Draw the deck diagrams into deck/img and the table of parts into NOTES.md. Usage: npm run rajah
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figures, loadInput } from './figures.ts';
import { readParts, withPartsTable } from './parts.ts';

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
for (const [name, svg] of Object.entries(figures(loadInput()))) {
  writeFileSync(join('deck/img', name), svg);
  console.log(`rajah: deck/img/${name}`);
}
writeFileSync('NOTES.md', withPartsTable(readFileSync('NOTES.md', 'utf8'), readParts()));
console.log('rajah: NOTES.md, table of parts');
