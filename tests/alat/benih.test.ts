import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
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

  it('carries the finale label into label.json, README line 3 and the title', () => {
    const label = labelFor(SAMPLE, config);
    expect(label).toBe('Clone Hackathon build · haX.baby · not affiliated with Sample Target');
    expect(JSON.parse(text('src/data/label.json')).text).toBe(label);
    expect(text('README.md').split('\n')[2]).toBe(`${label}.`);
    expect(text('index.html')).toMatch(/<title>Benih Uji · Clone Hackathon build<\/title>/);
    expect(text('index.html')).toContain('<meta name="robots" content="noindex" />');
  });

  it('has the required README sections and an empty tokens.css', () => {
    for (const h of ['## AI disclosure', '## Clean-room method', '## Parity report', '## Known gaps', '## Built during Clone Hackathon', '## License']) {
      expect(text('README.md')).toContain(h);
    }
    expect(text('src/styles/tokens.css')).not.toMatch(/--[a-z]/);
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
    expect(JSON.parse(text('alat/pariti/config.json')).doc).toBe(config.parityDoc);
    expect(JSON.parse(text(`alat/pariti/${config.parityDoc}`)).item).toEqual([]);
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

  it('allows captures of local hosts and the finale domain only', () => {
    expect(JSON.parse(text('alat/tangkap/config.json')).allowedHosts).toEqual(['localhost', '127.0.0.1', SAMPLE.domain]);
  });

  it('measures side by side like the kit, but trusts no tracked reference folder (ADR 0049)', () => {
    const kit = JSON.parse(readFileSync('alat/sebelah/config.json', 'utf8'));
    expect(kit.openLicenceReferences.length).toBeGreaterThan(0);
    expect(JSON.parse(text('alat/sebelah/config.json'))).toEqual({ ...kit, openLicenceReferences: [] });
    for (const f of ['measure.ts', 'ukur.ts', 'pngjs.d.ts']) expect(plan.has(`alat/sebelah/${f}`), f).toBe(true);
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
