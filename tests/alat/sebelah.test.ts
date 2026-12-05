import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { ParityDoc, ParityItem } from '../../alat/pariti/schema.ts';
import { assertPrivate, insideRoot, runGit } from '../../alat/sebelah/guard.ts';
import type { GitRunner } from '../../alat/sebelah/guard.ts';
import { renderSebelah } from '../../alat/sebelah/html.ts';
import { filesForRef, pairShots, parseShot } from '../../alat/sebelah/pair.ts';
import type { SebelahConfig } from '../../alat/sebelah/pair.ts';

const config = JSON.parse(readFileSync('alat/sebelah/config.json', 'utf8')) as SebelahConfig;
const item = (id: string, rujukan: string[], keterangan = id): ParityItem => ({
  id, kategori: id.charAt(0), berat: 1, keterangan, viewport: ['desktop', 'mobile'], status: 'todo',
  bukti: { e2e: [], kita: [], rujukan },
});
const doc = (items: ParityItem[]): ParityDoc => ({ versi: 1, sumber: 'test', item: items });
const tmp: string[] = [];
const mk = () => {
  const d = mkdtempSync(join(tmpdir(), 'sebelah-test-'));
  tmp.push(d);
  return d;
};
afterAll(() => {
  for (const d of tmp) rmSync(d, { recursive: true, force: true });
});

describe('pairing our captures with reference IDs', () => {
  it('parses capture names written by alat/tangkap', () => {
    expect(parseShot('V05-desktop-default.png')).toEqual({ id: 'V05', viewport: 'desktop', state: 'default' });
    expect(parseShot('index.json')).toBeNull();
  });

  it('matches a reference ID by exact stem or "-ID" suffix, images only', () => {
    const files = ['clone-keep-D01.png', 'D01.jpg', 'clone-keep-D010.png', 'clone-keep-D01.mp4', 'xD01.png'];
    expect(filesForRef('D01', files, config)).toEqual(['D01.jpg', 'clone-keep-D01.png']);
  });

  it('keeps desktop references for desktop captures and mobile ones for mobile', () => {
    const d = doc([item('V05', ['D07', 'M02']), item('V06', [])]);
    const refs = ['clone-keep-D07.png', 'clone-keep-M02.png'];
    const pairs = pairShots(['V05-mobile-default.png', 'V05-desktop-default.png', 'V06-desktop-default.png', 'index.json'], refs, d, config);
    expect(pairs.map((p) => [p.ours, p.references])).toEqual([
      ['V05-desktop-default.png', ['clone-keep-D07.png']],
      ['V05-mobile-default.png', ['clone-keep-M02.png']],
      ['V06-desktop-default.png', []],
    ]);
  });
});

describe('side-by-side page', () => {
  const pairs = pairShots(['V01-desktop-default.png', 'V02-desktop-open.png'], ['D01.png'], doc([item('V01', ['D01'], '<b>Header</b>'), item('V02', [])]), config);
  const html = renderSebelah(pairs, config, '2026-12-05T00:00:00Z');

  it('has an opacity slider and the configured grid on each compared pair', () => {
    expect(html).toContain('type="range"');
    expect(html).toContain(`background-size:${config.gridPx}px ${config.gridPx}px`);
    expect(html).toContain('src="rujukan/D01.png"');
    expect(html).toContain('1 of 2 captures have a reference');
  });

  it('escapes item text and marks captures without a reference', () => {
    expect(html).toContain('&lt;b&gt;Header&lt;/b&gt;');
    expect(html).not.toContain('<b>Header</b>');
    expect(html).toContain('No reference capture for this item yet.');
  });

  it('loads nothing from the network', () => {
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
  });
});

describe('reference folder guard (K6)', () => {
  const fake = (ignored: boolean, tracked: string, repo = true): GitRunner => (_root, args) => {
    if (args[0] === 'rev-parse') return { status: repo ? 0 : 128, stdout: '' };
    if (args[0] === 'check-ignore') return { status: ignored ? 0 : 1, stdout: '' };
    return { status: 0, stdout: tracked };
  };

  it('accepts a folder outside the repo without asking git', () => {
    const root = mk();
    const never: GitRunner = () => { throw new Error('git called'); };
    expect(() => assertPrivate(root, mk(), 'reference folder', never)).not.toThrow();
    expect(insideRoot(root, join(root, 'a'))).toBe('a');
  });

  it('refuses a folder inside the repo that git does not ignore, or that holds tracked files', () => {
    const root = mk();
    expect(() => assertPrivate(root, join(root, 'alat'), 'reference folder', fake(false, ''))).toThrow(/not ignored by git/);
    expect(() => assertPrivate(root, join(root, 'dalaman/rujukan'), 'reference folder', fake(true, 'dalaman/rujukan/D01.png\n'))).toThrow(/tracked by git/);
    expect(() => assertPrivate(root, join(root, 'dalaman/rujukan'), 'reference folder', fake(true, ''))).not.toThrow();
    expect(() => assertPrivate(root, root, 'reference folder', fake(true, ''))).toThrow(/not ignored/);
    expect(() => assertPrivate(root, join(root, 'x'), 'reference folder', fake(true, '', false))).toThrow(/not a git work tree/);
  });

  it('works against a real git repo (GIT_* variables stripped)', () => {
    const root = mk();
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    const git = (...a: string[]) => spawnSync('git', ['-C', root, ...a], { env, encoding: 'utf8' });
    git('init', '-q');
    writeFileSync(join(root, '.gitignore'), 'dalaman/\n');
    mkdirSync(join(root, 'dalaman/rujukan'), { recursive: true });
    mkdirSync(join(root, 'publik'));
    writeFileSync(join(root, 'publik/D01.png'), 'x');
    git('add', '.');
    expect(runGit(root, ['ls-files']).stdout).toContain('publik/D01.png');
    expect(() => assertPrivate(root, join(root, 'dalaman/rujukan'), 'reference folder')).not.toThrow();
    expect(() => assertPrivate(root, join(root, 'publik'), 'reference folder')).toThrow(/not ignored/);
  });

  it("accepts this repo's default output folders before they exist (directory-only .gitignore patterns)", () => {
    const root = mk();
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    spawnSync('git', ['-C', root, 'init', '-q'], { env });
    writeFileSync(join(root, '.gitignore'), readFileSync('.gitignore', 'utf8'));
    const video = JSON.parse(readFileSync('alat/video/config.json', 'utf8')) as { outDir: string };
    for (const outDir of [config.outDir, video.outDir, config.oursDir]) {
      expect(() => assertPrivate(root, join(root, outDir), 'output folder'), outDir).not.toThrow();
    }
  });
});

describe('sebelah CLI', () => {
  it('refuses a tracked folder of this repo as the reference folder (rc 2)', async () => {
    const { main } = await import('../../alat/sebelah/cli.ts');
    expect(main(['alat', '--out', mk()])).toBe(2);
  });

  it('writes index.html with copied images for folders outside the repo', async () => {
    const { main } = await import('../../alat/sebelah/cli.ts');
    const ours = mk();
    const refs = mk();
    const out = mk();
    writeFileSync(join(ours, 'V01-desktop-default.png'), 'ours');
    writeFileSync(join(refs, 'clone-keep-D01.png'), 'ref');
    const docFile = join(mk(), 'doc.json');
    writeFileSync(docFile, JSON.stringify(doc([{ ...item('V01', ['D01']), viewport: ['desktop'] }])));
    expect(main([refs, '--ours', ours, '--out', out, '--doc', docFile])).toBe(0);
    expect(readFileSync(join(out, 'rujukan/clone-keep-D01.png'), 'utf8')).toBe('ref');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('1 of 1 captures have a reference');
  });
});
