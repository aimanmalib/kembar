import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planProject, writeProject } from '../../alat/benih/benih.ts';
import { loadBenihConfig, SAMPLE } from '../../alat/benih/cli.ts';

// The generated finale project in a real git repo, with its hooks turned on the way the finale plan does it.
const config = loadBenihConfig();
const max = 400; // checklist item C04; the shipped config must say the same (first test)
let root: string;
let repo: string;
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
};
const git = (...args: string[]) => spawnSync('git', args, { cwd: repo, env, encoding: 'utf8' });
const ok = (...args: string[]) => {
  const r = git(...args);
  expect(r.status, `git ${args.join(' ')}: ${r.stderr}`).toBe(0);
  return r.stdout.trim();
};
const put = (path: string, lines: number, text = 'line') => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), `${text}\n`.repeat(lines));
};
/** The host gate runs the kit's own copy, so a change to the finale's config cannot loosen it. */
const gateCheck = (...args: string[]) => spawnSync(process.execPath, [resolve('alat/gerbang/saiz.ts'), ...args], { env, encoding: 'utf8' });

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'kembar-saiz-'));
  repo = join(root, 'finale');
  writeProject(repo, resolve('.'), planProject(resolve('.'), 'alat/benih/templat', SAMPLE, config));
  ok('init', '-q', '-b', 'main');
  ok('config', 'core.hooksPath', 'scripts/hooks');
  ok('add', '-A');
  ok('commit', '-qm', 'Generated scaffold from the kit'); // far over the limit: the root commit is allowed
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('commit size in the finale repo', { timeout: 60_000 }, () => {
  it('ships the 400-line limit and leaves the imported checklist out of the count', () => {
    const rules = JSON.parse(ok('show', 'HEAD:alat/gerbang/config.json')).report.commits;
    expect(rules.maxLines).toBe(max);
    expect(rules.generated).toContain(`alat/pariti/${config.parityDoc}`);
  });

  it('accepts 400 hand-written lines and refuses 401', () => {
    const before = ok('rev-parse', 'HEAD');
    put('src/a.ts', max + 1);
    ok('add', '-A');
    const refused = git('commit', '-qm', 'Add one line too many');
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toContain('changes 401 hand-written lines; the limit is 400');
    expect(ok('rev-parse', 'HEAD')).toBe(before);

    put('src/a.ts', max);
    ok('add', '-A');
    ok('commit', '-qm', 'Add exactly the limit');
    expect(gateCheck('--repo', repo).status).toBe(0);
  });

  it('counts the files named on the command line, not everything that is staged', () => {
    put('src/b.ts', 300);
    put('src/c.ts', 300);
    ok('add', '-A');
    expect(git('commit', '-qm', 'Add both files').status).not.toBe(0);
    ok('commit', '-qm', 'Add the first file', '--', 'src/b.ts');
    ok('commit', '-qm', 'Add the second file', '--', 'src/c.ts');
  });

  it('does not count generated files', () => {
    put(`alat/pariti/${config.parityDoc}`, 900);
    put('laporan/gerbang.json', 900);
    ok('add', '-A');
    ok('commit', '-qm', 'Import the checklist and the report');
  });

  it('catches a commit that skipped the hook, at push and in the gate, even with a loosened config', () => {
    ok('init', '-q', '--bare', join(root, 'origin.git'));
    ok('remote', 'add', 'origin', join(root, 'origin.git'));
    ok('push', '-q', 'origin', 'main');
    expect(gateCheck('--repo', repo).stdout).toContain('none over 400');

    put('src/d.ts', max + 1);
    ok('add', '-A');
    ok('commit', '-q', '--no-verify', '-m', 'Skip the hook this once');
    const push = git('push', '-q', 'origin', 'main');
    expect(push.status).not.toBe(0);
    expect(push.stderr).toContain('changes 401 hand-written lines');

    const file = join(repo, 'alat/gerbang/config.json');
    writeFileSync(file, ok('show', 'HEAD:alat/gerbang/config.json').replace('"maxLines": 400', '"maxLines": 9000'));
    ok('commit', '-qam', 'Raise the limit in the finale');
    const gate = gateCheck('HEAD', '--repo', repo);
    expect(gate.status).toBe(1);
    expect(gate.stderr).toContain('changes 401 hand-written lines');
  });

  it('is never a pass when it cannot measure', () => {
    expect(gateCheck('no-such-revision', '--repo', repo).status).toBe(2);
    expect(gateCheck('--repo', root).status).toBe(2);
    const shallow = join(root, 'shallow');
    ok('clone', '-q', '--depth', '1', `file://${repo}`, shallow);
    expect(gateCheck('--repo', shallow).stderr).toContain('shallow');
  });
});
