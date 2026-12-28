#!/usr/bin/env node
// `npm run dossier`: writes the notes of `/?dossier` again after a change in docs/ROUND-1.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { asFile, buildDossier, OUT, readConfig, SOURCE } from './dossier.ts';

const seed = buildDossier(readFileSync(SOURCE, 'utf8'), readConfig());
writeFileSync(OUT, asFile(seed));
console.log(`${OUT}: ${seed.notes.length} notes`);
