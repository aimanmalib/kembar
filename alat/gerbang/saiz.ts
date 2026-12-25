#!/usr/bin/env node
// Refuses commits over the C04 line limit (ADR 0044). Limit and generated files = config.json report.commits.
//   node alat/gerbang/saiz.ts --staged               the commit about to be made (scripts/hooks/pre-commit)
//   node alat/gerbang/saiz.ts [rev] [--repo <dir>]   every commit reachable from rev (default HEAD), except the
//                                                    generated root commit (scripts/hooks/pre-push, finale gate)
// Exit 0 = all within the limit, 1 = over, 2 = could not measure (never a pass).

import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIZE_LOG_ARGS, STAGED_ARGS, handWritten, measureCommits, parseSizes } from './commits.ts';
import { gate } from './settings.ts';

/** `cwd` null = the repo of the running hook, where git's own GIT_* variables name the right index. */
function git(cwd: string | null, args: string[]) {
  const env = cwd === null ? process.env : Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  return spawnSync('git', args, { cwd: cwd ?? process.cwd(), env, encoding: 'utf8', maxBuffer: 1 << 28 });
}

function unmeasured(why: string): number {
  console.error(`saiz: could not measure: ${why.trim()}`);
  return 2;
}

function staged(): number {
  const { maxLines, generated } = gate.report.commits;
  // No HEAD yet: this is the root commit, the generated scaffold.
  if (git(null, ['rev-parse', '--verify', '-q', 'HEAD']).status !== 0) return 0;
  const diff = git(null, STAGED_ARGS);
  if (diff.status !== 0) return unmeasured(diff.stderr);
  const lines = handWritten(diff.stdout.split('\n'), generated);
  if (lines <= maxLines) return 0;
  console.error(`saiz: this commit changes ${lines} hand-written lines; the limit is ${maxLines}. Stage part of it with \`git add <files>\`.`);
  return 1;
}

function history(rev: string, repo: string): number {
  const rules = gate.report.commits;
  const shallow = git(repo, ['rev-parse', '--is-shallow-repository']);
  if (shallow.status !== 0) return unmeasured(shallow.stderr);
  if (shallow.stdout.trim() === 'true') return unmeasured('a shallow clone hides older commits');
  const log = git(repo, [...SIZE_LOG_ARGS, rev, '--']);
  if (log.status !== 0) return unmeasured(log.stderr);
  const m = measureCommits(parseSizes(log.stdout, rules), rules);
  for (const c of m.over) console.error(`saiz: ${c.sha} changes ${c.lines} hand-written lines; the limit is ${m.maxLines}`);
  if (m.over.length === 0) console.log(`saiz: ${m.measured} commits, none over ${m.maxLines} hand-written lines`);
  return m.over.length === 0 ? 0 : 1;
}

function main(argv: string[]): number {
  const args = [...argv];
  if (args.includes('--staged')) return staged();
  const at = args.indexOf('--repo');
  const [, repo = '.'] = at === -1 ? [] : args.splice(at, 2);
  return history(args[0] ?? 'HEAD', resolve(repo));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
