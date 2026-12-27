#!/usr/bin/env node
// Puts the 1440 px reference and the rebuild side by side in docs/images, pixel for pixel.
// Usage: node alat/latihan-visual/gambar.ts [folder-with-our-captures]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const { pair, stills } = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8')) as {
  stills: { file: string }[];
  pair: { ours: string; file: string; out: string; gutterPx: number; gutterGrey: number };
};

if (!stills.some((s) => s.file === pair.file)) throw new Error(`gambar: ${pair.file} is not one of the stills`);
const reference = PNG.sync.read(readFileSync(join(HERE, 'acuan', pair.file)));
const ours = PNG.sync.read(readFileSync(join(resolve(ROOT, process.argv[2] ?? pair.ours), pair.file)));
if (ours.width !== reference.width || ours.height !== reference.height) throw new Error('gambar: the two pictures have different sizes');

const { width, height } = reference;
const both = new PNG({ width: width * 2 + pair.gutterPx, height });
for (let at = 0; at < both.data.length; at += 4) both.data.set([pair.gutterGrey, pair.gutterGrey, pair.gutterGrey, 255], at);
PNG.bitblt(reference, both, 0, 0, width, height, 0, 0);
PNG.bitblt(ours, both, 0, 0, width, height, width + pair.gutterPx, 0);
writeFileSync(join(ROOT, pair.out), PNG.sync.write(both, { colorType: 2 }));
console.log(`gambar: ${pair.out}, ${both.width}×${height}`);
