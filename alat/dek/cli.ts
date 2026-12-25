#!/usr/bin/env node
// Draw the deck diagrams into deck/img. Usage: npm run rajah
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figures, loadInput } from './figures.ts';

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
for (const [name, svg] of Object.entries(figures(loadInput()))) {
  writeFileSync(join('deck/img', name), svg);
  console.log(`rajah: deck/img/${name}`);
}
