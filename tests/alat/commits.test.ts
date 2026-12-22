import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SIZE_LOG_ARGS, commitsHold, measureCommits, parseSizes } from '../../alat/gerbang/commits.ts';
import type { CommitRules } from '../../alat/gerbang/commits.ts';

const rules: CommitRules = { since: null, maxLines: 10, minSubjectWords: 3, generated: ['laporan/', 'package-lock.json'] };
const sha = (c: string) => c.repeat(40);
const row = (c: string, date: string, parent: string, subject: string, stat: string[]) =>
  `\x01${sha(c)}\t${date}\t${parent}\t${subject}\n\n${stat.join('\n')}\n`;

const log = [
  row('a', '2026-01-01T10:00:00Z', '', 'Generated scaffold', ['900\t0\tsrc/all.ts']),
  row('b', '2026-01-02T10:00:00+08:00', sha('a'), 'Add the store', ['6\t4\tsrc/a.ts', '500\t0\tlaporan/x.json', '-\t-\tpublic/i.png']),
  row('c', '2026-01-03T10:00:00Z', sha('b'), 'wip', ['7\t4\tsrc/a.ts']),
].join('');

describe('parseSizes', () => {
  it('skips the root commit, generated files and binaries, and adds both directions', () => {
    expect(parseSizes(log, rules).map((c) => [c.sha, c.lines])).toEqual([['bbbbbbb', 10], ['ccccccc', 11]]);
  });

  it('compares the start as an instant, not as text', () => {
    // 10:00+08:00 is 02:00Z: before a 03:00Z start although "10:00" sorts after it.
    expect(parseSizes(log, { ...rules, since: '2026-01-02T03:00:00Z' }).map((c) => c.sha)).toEqual(['ccccccc']);
  });
});

describe('measureCommits', () => {
  it('counts the limit itself as small and lists what is over it', () => {
    const m = measureCommits(parseSizes(log, rules), rules);
    expect(m).toMatchObject({ measured: 2, small: 1, meaningful: 1, medianLines: 10.5, largest: { sha: 'ccccccc', lines: 11 }, over: [{ sha: 'ccccccc', lines: 11 }] });
    expect(commitsHold(m)).toBe(false);
  });

  it('holds only when every commit is small and has a real subject', () => {
    const [b, c] = parseSizes(log, rules);
    expect(commitsHold(measureCommits([b!], rules))).toBe(true);
    expect(commitsHold(measureCommits([b!, { ...c!, lines: 1 }], rules))).toBe(false);
    expect(commitsHold(measureCommits([b!, { ...c!, subject: 'Fix the store' }], rules))).toBe(false);
  });

  it('is unknown, not passed, when nothing was measured', () => {
    expect(commitsHold(null)).toBeNull();
    expect(commitsHold(measureCommits([], rules))).toBeNull();
  });
});

describe('against real git output', { timeout: 60_000 }, () => {
  const temps: string[] = [];
  afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

  it('reads the log format the cli asks for', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'kembar-commits-'));
    temps.push(cwd);
    const env = {
      ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
    };
    const git = (...args: string[]) => {
      const r = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
      expect(r.status, r.stderr).toBe(0);
      return r.stdout;
    };
    git('init', '-q');
    writeFileSync(join(cwd, 'a.txt'), '1\n2\n');
    git('add', '.');
    git('commit', '-qm', 'Root scaffold commit');
    writeFileSync(join(cwd, 'a.txt'), '1\n3\n4\n');
    git('commit', '-qam', 'Change the second line');
    expect(parseSizes(git(...SIZE_LOG_ARGS, 'HEAD'), rules)).toMatchObject([{ subject: 'Change the second line', lines: 3 }]);
  });
});
