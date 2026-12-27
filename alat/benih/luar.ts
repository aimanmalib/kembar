// Dry-run stage (ADR 0055): the comparing tools stay in the kit, so they have to work on a project outside it.
// Runs in the generated project: serves its build, then imports a checklist, captures the page in both browsers,
// compares the captures with a private copy of themselves and writes the report, each with the kit's own command.

import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = 'alat/pariti/pariti.json';
const dir = process.cwd();
const url = `http://127.0.0.1:${process.env.E2E_PORT ?? 4184}`;
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function run(command: string, args: string[]): string {
  const r = spawnSync(command, args, { cwd: dir, env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${command} ${args.join(' ')} exited ${r.status}\n${r.stdout}${r.stderr}`);
  return r.stdout;
}
const tool = (path: string, ...args: string[]) => run(process.execPath, [join(KIT, 'alat', path), ...args]);
const read = (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8'));
function expect(ok: boolean, what: string): void {
  if (!ok) throw new Error(`luar: ${what}`);
}

async function served(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error(`luar: nothing answers at ${url}`);
}

const [, port = ''] = url.split('127.0.0.1:');
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', port, '--strictPort'], { cwd: dir, env, stdio: 'ignore' });
try {
  await served();
  // The clean-room guard asks git what is ignored, as it will in the real repository.
  run('git', ['init', '-q']);
  writeFileSync(join(dir, 'laporan-senarai.txt'), 'V01: The page\n');
  mkdirSync(dirname(join(dir, DOC)), { recursive: true });
  const doc = JSON.parse(tool('pariti/cli.ts', 'import', 'laporan-senarai.txt', '--viewport', 'desktop,mobile'));
  doc.item[0].bukti.rujukan = ['desktop-default', 'mobile-default'];
  writeFileSync(join(dir, DOC), JSON.stringify(doc));
  expect(tool('pariti/cli.ts', 'validate', DOC).trim() === 'valid', 'the imported checklist is not valid');

  const at = ['--repo', dir, '--doc', DOC];
  tool('tangkap/cli.ts', url, ...at);
  const shots = ['V01-desktop-default.png', 'V01-mobile-default.png'];
  for (const s of shots) expect(existsSync(join(dir, 'laporan/kita', s)), `no capture ${s}`);

  cpSync(join(dir, 'laporan/kita'), join(dir, 'laporan/tangkapan-rujukan'), { recursive: true });
  tool('sebelah/cli.ts', 'laporan/tangkapan-rujukan', ...at);
  expect(existsSync(join(dir, 'laporan/sebelah/index.html')), 'no side-by-side page');
  tool('sebelah/cli.ts', 'laporan/tangkapan-rujukan', '--ukur', ...at);
  expect(existsSync(join(dir, 'laporan/sebelah.json')), 'no measured numbers');

  tool('gerbang/cli.ts', ...at);
  const gate = read('laporan/gerbang.json');
  expect(gate.C01 === 0 && gate.C02 === 0 && gate.e2e.passed > 0, `the report does not read this project's test run: ${JSON.stringify(gate)}`);
  expect(read('laporan/pariti.json').items === 1, 'the report does not read this project\'s checklist');
  console.log(`luar: checklist, captures, side by side and report work on ${dir}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  server.kill();
}
