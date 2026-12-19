#!/usr/bin/env node
// Regenerates src/data/icons.json from the installed Material Symbols package.
// Usage: node alat/ikon/cli.ts [packageDir]   (default: node_modules/<package>)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSet, type IconConfig } from './ikon.ts';

const config = JSON.parse(readFileSync('alat/ikon/config.json', 'utf8')) as IconConfig;
const dir = process.argv[2] ?? join('node_modules', config.package);
const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string };
writeFileSync(config.out, `${JSON.stringify(buildSet(config, dir, version), null, 2)}\n`);
console.log(`${config.out}: ${config.names.length} icons from ${config.package}@${version}`);
