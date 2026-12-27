#!/usr/bin/env node
// `npm run saiz-repo` counts the files git keeps and writes the sentence under "Where things are" in README.md.
// `git add` new files first: only files git knows are counted.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replaceBetween } from './readme.ts';
import { gate } from './settings.ts';

export interface RepoSize {
  app: number;
  tests: number;
  tools: number;
}

export function countFiles(files: string[]): RepoSize {
  const { app, tests, tools } = gate.report.readme.size;
  const under = (folders: string[]) => files.filter((f) => folders.some((d) => f.startsWith(d))).length;
  return { app: under(app), tests: under(tests), tools: under(tools) };
}

export const sizeSentence = ({ app, tests, tools }: RepoSize): string =>
  `The app is ${app} files in \`src/\`. Tests are ${tests} files. The tools are ${tools} files, kept apart in \`alat/\`.`;

function main(): void {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = spawnSync('git', ['ls-files'], { env, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (git.status !== 0) throw new Error(`saiz-repo: git ls-files: ${git.stderr}`);
  const { file, size } = gate.report.readme;
  const sentence = sizeSentence(countFiles(git.stdout.split('\n').filter((f) => f && existsSync(f))));
  const next = replaceBetween(readFileSync(file, 'utf8'), size.start, size.end, sentence);
  if (next === null) throw new Error(`saiz-repo: ${file} has no ${size.start}`);
  writeFileSync(file, next);
  console.log(sentence);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
