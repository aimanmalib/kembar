// ADR 0055: the tools stay in this repository and work on another one with --repo.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planProject, writeProject } from '../../alat/benih/benih.ts';
import { loadBenihConfig, SAMPLE } from '../../alat/benih/cli.ts';
import { DEFAULT_DOC } from '../../alat/pariti/io.ts';
import { KIT, takeDoc, takeRepo } from '../../alat/repo.ts';
import { captureFor } from '../../alat/tangkap/plan.ts';

const DOC = 'alat/pariti/pariti.json';
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const run = (tool: string, ...args: string[]) => spawnSync(process.execPath, [`alat/${tool}/cli.ts`, ...args], { env, encoding: 'utf8' });
let root: string;
let repo: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'kembar-repo-'));
  repo = join(root, 'finale');
  writeProject(repo, KIT, planProject(KIT, 'alat/benih/templat', SAMPLE, loadBenihConfig()));
  spawnSync('git', ['init', '-q', repo], { env });
  mkdirSync(join(repo, 'alat/pariti'), { recursive: true });
  const item = { id: 'V01', kategori: 'V', berat: 1, keterangan: 'Page', viewport: ['desktop'], status: 'todo', bukti: { e2e: [], kita: [], rujukan: ['D01'] } };
  writeFileSync(join(repo, DOC), JSON.stringify({ versi: 1, sumber: 'test', item: [item] }));
  mkdirSync(join(repo, 'laporan/kita'), { recursive: true });
  writeFileSync(join(repo, 'laporan/kita/V01-desktop-default.png'), 'ours');
  for (const folder of ['laporan/tangkapan-rujukan', 'pictures']) {
    mkdirSync(join(repo, folder));
    writeFileSync(join(repo, folder, 'D01.png'), 'reference');
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('--repo and --doc', () => {
  it('stay on this repository and its checklist when they are not given', () => {
    expect(takeRepo(['x'])).toBe(resolve('.'));
    expect(takeDoc([], KIT)).toBe(DEFAULT_DOC);
  });

  it('are taken out of the arguments, and the checklist is read from the other repository', () => {
    const args = ['url', '--repo', repo, '--doc', DOC];
    expect(takeDoc(args, takeRepo(args))).toBe(join(repo, DOC));
    expect(args).toEqual(['url']);
  });

  it('refuse a missing folder, and another repository without its own checklist', () => {
    expect(() => takeRepo(['--repo', join(root, 'none')])).toThrow(/no folder/);
    expect(() => takeRepo(['--repo'])).toThrow(/no folder/);
    for (const [tool, ...rest] of [['gerbang'], ['sebelah', 'pictures'], ['tangkap', 'http://127.0.0.1:1']] as [string, ...string[]][]) {
      const r = run(tool, ...rest, '--repo', repo);
      expect(r.status, tool).toBe(2);
      expect(r.stderr, tool).toContain('--repo needs --doc');
    }
  }, 60_000);
});

describe('the tools on another repository', () => {
  it('capture only this machine and the site that repository deploys', () => {
    expect(captureFor(KIT).allowedHosts).toContain('kembar.sasateguh.com');
    expect(captureFor(repo).allowedHosts).toEqual(['localhost', '127.0.0.1', SAMPLE.domain]);
    for (const url of ['https://example.org', 'https://kembar.sasateguh.com']) {
      const r = run('tangkap', url, '--repo', repo, '--doc', DOC);
      expect(r.status, url).toBe(2);
      expect(r.stderr, url).toContain('refused');
    }
  }, 60_000);

  it('film only that site, with the captions written there', () => {
    const refused = run('video', 'https://kembar.sasateguh.com', '--rancang', '--repo', repo);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toContain('refused');
    expect(run('video', `https://${SAMPLE.domain}`, '--rancang', '--repo', repo).status).toBe(0);
    expect(existsSync(join(repo, 'laporan/video/sari.srt'))).toBe(true);
  }, 60_000);

  it('put the side-by-side page there, and refuse references its git could pick up', () => {
    const page = join(repo, 'laporan/sebelah/index.html');
    const refused = run('sebelah', 'pictures', '--repo', repo, '--doc', DOC);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toContain('not ignored by git');
    expect(existsSync(page)).toBe(false);
    const r = run('sebelah', 'laporan/tangkapan-rujukan', '--repo', repo, '--doc', DOC);
    expect(r.stdout).toContain('1 captures, 1 with a reference');
    expect(existsSync(page)).toBe(true);
  }, 60_000);

  it('write its report there and leave this repository alone', () => {
    const ours = ['laporan/gerbang.json', 'laporan/pariti.json', 'src/data/checks.json', 'README.md', 'docs/PARITY.md'];
    const before = ours.map((f) => readFileSync(f, 'utf8'));
    // Full reports and a src/data folder: all that would make the kit write its own /about numbers.
    mkdirSync(join(repo, 'src/data'));
    const count = { projectName: 'chromium-1440', status: 'expected', results: [{ status: 'passed' }], annotations: [] };
    writeFileSync(join(repo, 'e2e.json'), JSON.stringify({ suites: [{ title: 'x.spec.ts', file: 'x.spec.ts', specs: [{ title: 'x', ok: true, tests: [count] }] }] }));
    writeFileSync(join(repo, 'unit.json'), JSON.stringify({ numTotalTests: 1, numPassedTests: 1, numFailedTests: 0, numPendingTests: 0, numTodoTests: 0, success: true, testResults: [{}] }));
    const r = run('gerbang', '--repo', repo, '--doc', DOC, '--e2e', 'e2e.json', '--unit', 'unit.json');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('e2e=1/1');
    expect(JSON.parse(readFileSync(join(repo, 'laporan/pariti.json'), 'utf8')).items).toBe(1);
    expect(readFileSync(join(repo, 'docs/PARITY.md'), 'utf8')).toContain('1 items in total');
    expect(readdirSync(join(repo, 'src/data'))).toEqual([]);
    expect(ours.map((f) => readFileSync(f, 'utf8'))).toEqual(before);
  }, 60_000);
});
