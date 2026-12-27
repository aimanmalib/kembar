import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { labelFor, planProject, validateOptions, writeProject } from '../../alat/benih/benih.ts';
import { checkProject, generate, loadBenihConfig, SAMPLE } from '../../alat/benih/cli.ts';
import { parseSiteEnv, traefikRoute } from '../../alat/benih/deploy.ts';

const ROOT = resolve('.');
const config = loadBenihConfig();
const plan = planProject(ROOT, 'alat/benih/templat', SAMPLE, config);
const text = (path: string) => plan.get(path)?.content ?? '';
const tmp: string[] = [];
const mk = () => {
  const d = mkdtempSync(join(tmpdir(), 'benih-test-'));
  tmp.push(d);
  return d;
};
afterAll(() => {
  for (const d of tmp) rmSync(d, { recursive: true, force: true });
});

describe('finale project plan', () => {
  it('fills every placeholder', () => {
    for (const [path, file] of plan) expect(file.content, path).not.toMatch(/\{\{[A-Z_]+\}\}/);
  });

  it('carries the finale label into the page body as plain text, README line 3 and the title', () => {
    const label = labelFor(SAMPLE, config);
    expect(label).toBe('Clone Hackathon build · haX.baby · not affiliated with Sample Target');
    const [, body = ''] = text('index.html').split('<body>');
    expect(body).toContain(`<p data-testid="event-label">${label}</p>`);
    expect(text('README.md').split('\n')[2]).toBe(`${label}.`);
    expect(text('index.html')).toMatch(/<title>Benih Uji · Clone Hackathon build<\/title>/);
    expect(text('index.html')).toContain('<meta name="robots" content="noindex" />');
  });

  // The rules ask for every component, stylesheet and state machine to be built from scratch (ADR 0055).
  it('holds no component, no stylesheet and no state code: one empty entry file', () => {
    const paths = [...plan.keys()];
    expect(paths.filter((p) => /\.(css|scss|less|jsx|vue|svelte)$/.test(p))).toEqual([]);
    expect(paths.filter((p) => p.endsWith('.tsx'))).toEqual(['src/main.tsx']);
    expect(paths.filter((p) => p.startsWith('src/'))).toEqual(['src/main.tsx']);
    const entry = text('src/main.tsx');
    expect(entry.match(/from '[^']+'/g)).toEqual(["from 'react'", "from 'react-dom/client'"]);
    expect(entry).toContain('.render(<StrictMode />)');
    expect(text('index.html')).not.toMatch(/<style|style=/);
  });

  it('takes only the checks its own tests and hooks run from alat/', () => {
    const tools = [...plan.keys()].filter((p) => p.startsWith('alat/'));
    expect(tools.length).toBeGreaterThan(0);
    for (const p of tools) expect(p).toMatch(/^alat\/gerbang\//);
    // Every relative import lands on a file that is there.
    for (const [path, file] of plan) {
      if (!/\.(ts|tsx)$/.test(path)) continue;
      for (const [, target = ''] of file.content.matchAll(/from '(\.{1,2}\/[^']+?)(?:\?raw)?'/g)) {
        expect(plan.has(join(dirname(path), target)), `${path} imports ${target}`).toBe(true);
      }
    }
  });

  it('has no script or TypeScript setting that points at a file left behind', () => {
    const { scripts } = JSON.parse(text('package.json')) as { scripts: Record<string, string> };
    expect(Object.keys(scripts).sort()).toEqual(['build', 'dev', 'preview', 'saiz', 'test', 'test:e2e', 'typecheck']);
    const { references } = JSON.parse(text('tsconfig.json')) as { references: { path: string }[] };
    expect(references.map((r) => r.path)).toEqual(['./tsconfig.app.json', './tsconfig.node.json']);
    for (const f of ['tsconfig.app.json', 'tsconfig.node.json']) expect(JSON.parse(text(f)).exclude, f).toEqual([]);
  });

  it('has the required README sections', () => {
    for (const h of ['## AI disclosure', '## Clean-room method', '## Parity report', '## Known gaps', '## Built during Clone Hackathon', '## License']) {
      expect(text('README.md')).toContain(h);
    }
  });

  it('serves safely: dist-only nginx image, shared headers in every location, SPA fallback', () => {
    const nginx = text('deploy/nginx.conf');
    const locations = nginx.split('location ').slice(1);
    expect(locations.length).toBeGreaterThan(1);
    for (const l of locations) expect(l).toContain('include /etc/nginx/snippets/headers.conf;');
    expect(nginx).toContain('try_files $uri /index.html;');
    expect(text('deploy/headers.conf')).toMatch(/Content-Security-Policy "default-src 'self'/);
    expect(text('deploy/headers.conf')).toContain('X-Robots-Tag "noindex"');
    expect(text('deploy/Dockerfile')).toContain('COPY --from=build /app/dist/ /usr/share/nginx/html/');
    for (const d of ['dalaman/', 'node_modules/', '.git/']) expect(text('.dockerignore').split('\n')).toContain(d);
    expect(text('public/robots.txt')).toContain('Allow: /');
  });

  it('keeps private folders out of git and leaves the Keep rehearsal data behind', () => {
    const ignore = text('.gitignore').split('\n');
    for (const p of ['/dalaman/', '/NEXT.md', '/PELAN-*.md', '/PASTE-*.md', 'laporan/tangkapan-rujukan/']) expect(ignore).toContain(p);
    expect(plan.has('alat/pariti/latihan.json')).toBe(false);
    expect(plan.has('alat/benih/cli.ts')).toBe(false);
  });

  it('ships a working deploy: site-agnostic deploy.sh, finale site.env and route', () => {
    const kitSite = parseSiteEnv(readFileSync('deploy/site.env', 'utf8'));
    // The kit's own route is the generator's output, so the finale route is the same shape.
    expect(readFileSync(`deploy/${kitSite.SITE_NAME}.traefik.yaml`, 'utf8')).toBe(traefikRoute(kitSite.SITE_NAME, kitSite.SITE_HOST));
    const deploy = plan.get('deploy/deploy.sh');
    expect(deploy?.mode).toBe(0o755);
    expect(deploy?.content).not.toContain(kitSite.SITE_NAME);
    expect(deploy?.content).not.toContain(kitSite.SITE_HOST);
    const site = parseSiteEnv(text('deploy/site.env'));
    expect(site).toEqual({ ...kitSite, SITE_NAME: SAMPLE.nama, SITE_HOST: SAMPLE.domain });
    const route = text(`deploy/${SAMPLE.nama}.traefik.yaml`);
    expect(route).toContain(`rule: Host(\`${SAMPLE.domain}\`)`);
    expect(route).toContain(`- url: http://${SAMPLE.nama}:80`);
    expect(route).not.toContain(kitSite.SITE_HOST);
    expect(text('.gitignore').split('\n')).toContain('deploy/CURRENT_TAG');
  });

  it('ships the health check deploy.sh waits for (ADR 0030)', () => {
    expect(text('deploy/deploy.sh')).toContain('.State.Health.Status');
    expect(text('deploy/Dockerfile')).toMatch(/^HEALTHCHECK /m);
  });

  it('refuses deploy and rollback while deploy/KUNCI exists (closing lock)', () => {
    const dir = mk();
    mkdirSync(join(dir, 'deploy'));
    for (const f of ['deploy/deploy.sh', 'deploy/site.env']) writeFileSync(join(dir, f), text(f));
    const run = (...args: string[]) => spawnSync('bash', [join(dir, 'deploy/deploy.sh'), ...args], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } });
    expect(run('--nope').status).toBe(2);
    writeFileSync(join(dir, 'deploy/KUNCI'), 'closed at T+71:30');
    for (const args of [[], ['--undur']]) {
      const r = run(...args);
      expect(r.status, args.join(' ')).toBe(1);
      expect(r.stderr).toMatch(/deploys are locked .*closed at T\+71:30/);
    }
    expect(text('.gitignore').split('\n')).toContain('deploy/KUNCI');
  });

  it('rejects a site.env with a missing value', () => {
    expect(() => parseSiteEnv('SITE_NAME=x\nSITE_HOST=x.example.com\n')).toThrow(/SITE_ENTRI/);
  });

  it('measures commit size over its own history, not from the rehearsal start (C04)', () => {
    expect(JSON.parse(text('alat/gerbang/config.json')).report.commits).toMatchObject({ since: null, maxLines: 400 });
  });

  it('locks the same dependencies as the kit under the new name', () => {
    const pkg = JSON.parse(text('package.json'));
    const lock = JSON.parse(text('package-lock.json'));
    const kit = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.name).toBe(SAMPLE.nama);
    expect(lock.name).toBe(SAMPLE.nama);
    expect(lock.packages[''].name).toBe(SAMPLE.nama);
    expect(pkg.dependencies).toEqual(kit.dependencies);
    expect(lock.packages[''].devDependencies).toEqual(pkg.devDependencies);
    expect(pkg.scripts.benih).toBeUndefined();
    expect(plan.get('scripts/gerbang-ujian.sh')?.mode).toBe(0o755);
  });

  it('validates options', () => {
    expect(validateOptions(SAMPLE)).toEqual([]);
    const errors = validateOptions({ ...SAMPLE, nama: 'Bad Name', domain: 'nope', sasaran: '{{x}}' }).join('\n');
    expect(errors).toMatch(/nama/);
    expect(errors).toMatch(/domain/);
    expect(errors).toMatch(/sasaran/);
  });
});

describe('writing the project', () => {
  // The finale's gate runs this script on a machine that has the finale repository and not the kit.
  it('ships a gate script that finishes without the kit', () => {
    const dir = join(mk(), 'finale');
    writeProject(dir, ROOT, plan);
    const bin = mk();
    const results = JSON.stringify({ suites: [{ specs: [{ tests: [{ results: [{}] }] }] }] });
    writeFileSync(join(bin, 'npm'), '#!/bin/sh\necho "npm $*" >> ran.txt\n');
    writeFileSync(join(bin, 'npx'), `#!/bin/sh\necho "npx $*" >> ran.txt\nmkdir -p test-results\necho '${results}' > test-results/e2e.json\n`);
    for (const f of ['npm', 'npx']) chmodSync(join(bin, f), 0o755);
    const r = spawnSync('bash', ['scripts/gerbang-ujian.sh'], { cwd: dir, encoding: 'utf8', env: { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` } });
    expect(r.stderr).toBe('');
    expect(r.stdout).toContain('gerbang-ujian: OK (1 e2e test runs)');
    const ran = readFileSync(join(dir, 'ran.txt'), 'utf8');
    for (const step of ['npm run typecheck', 'npx vitest run', 'npx vite build', 'npx playwright test']) expect(ran).toContain(step);
  });

  it('refuses a folder inside the kit repo and a non-empty folder', () => {
    expect(() => writeProject(join(ROOT, 'kembar2'), ROOT, plan)).toThrow(/inside the kit repo/);
    const full = mk();
    mkdirSync(join(full, 'x'));
    expect(() => writeProject(full, ROOT, plan)).toThrow(/not empty/);
  });

  // Same lockfile as the kit, so the kit's installed packages stand in for `npm ci` here;
  // the real `npm ci` dry run is `node alat/benih/cli.ts --uji-kering` in scripts/gerbang-ujian.sh.
  it('generates a project that builds, typechecks and passes its unit tests', () => {
    const dir = join(mk(), 'kembar2');
    expect(generate(dir, SAMPLE)).toEqual([]);
    mkdirSync(join(dir, 'node_modules'));
    for (const e of readdirSync(join(ROOT, 'node_modules'))) {
      if (e !== '.tmp' && e !== '.vite' && e !== '.vitest') symlinkSync(join(ROOT, 'node_modules', e), join(dir, 'node_modules', e));
    }
    expect(checkProject(dir, config.checkCommands)).toBeNull();
  }, 180_000);
});
