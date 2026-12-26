// Finale project generator (ADR 0005): builds the file
// map for a fresh clone repo from the kit's own config + alat/ + templat/.
// Pure planning lives here; writing to disk is writeProject().

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { insideRoot } from '../sebelah/guard.ts';
import type { DryRunConfig } from './kering.ts';
import { parseSiteEnv, siteEnv, siteEnvHeader, traefikRoute } from './deploy.ts';

export interface BenihConfig {
  copy: string[];
  skip: string[];
  renames: Record<string, string>;
  dropScripts: string[];
  parityDoc: string;
  labelTemplate: string;
  installCommand: string[];
  checkCommands: string[][];
  dryRun: DryRunConfig;
}

export interface BenihOptions {
  /** npm package name, e.g. kembar2. */
  nama: string;
  /** Display name for the title and README, e.g. Kembar2. */
  tajuk: string;
  /** Target product name for the event label, e.g. "Acme Notes". */
  sasaran: string;
  /** Live domain, e.g. kembar2.sasateguh.com. */
  domain: string;
  /** Kit reference written into the README (tag or commit). */
  kitRef: string;
}

export type FileMap = Map<string, { content: string; mode?: number }>;

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function validateOptions(o: BenihOptions): string[] {
  const errors: string[] = [];
  if (!NAME.test(o.nama)) errors.push(`nama "${o.nama}" must be a lowercase npm name`);
  if (!DOMAIN.test(o.domain)) errors.push(`domain "${o.domain}" is not a host name`);
  for (const [k, v] of Object.entries({ tajuk: o.tajuk, sasaran: o.sasaran, kitRef: o.kitRef })) {
    if (v.trim() === '' || /[{}<>\n"]/.test(v)) errors.push(`${k} must be non-empty plain text`);
  }
  return errors;
}

export function labelFor(o: BenihOptions, config: BenihConfig): string {
  return config.labelTemplate.replace('{sasaran}', o.sasaran);
}

function fill(text: string, o: BenihOptions, config: BenihConfig): string {
  const values: Record<string, string> = {
    TAJUK: o.tajuk, SASARAN: o.sasaran, DOMAIN: o.domain, KIT_REF: o.kitRef, LABEL: labelFor(o, config),
  };
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (all, key: string) => values[key] ?? all);
}

function walk(dir: string, base: string = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full, base) : [relative(base, full)];
  });
}

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

/** Every file of the finale project, keyed by path relative to its root. */
export function planProject(kitRoot: string, templateDir: string, o: BenihOptions, config: BenihConfig): FileMap {
  const files: FileMap = new Map();
  const add = (path: string, content: string, mode?: number) => files.set(path, mode ? { content, mode } : { content });
  for (const entry of config.copy) {
    const full = join(kitRoot, entry);
    const paths = statSync(full).isDirectory() ? walk(full).map((p) => join(entry, p)) : [entry];
    for (const p of paths) {
      if (config.skip.includes(p)) continue;
      add(p, readFileSync(join(kitRoot, p), 'utf8'), statSync(join(kitRoot, p)).mode & 0o111 ? 0o755 : undefined);
    }
  }
  for (const p of walk(templateDir)) {
    const target = config.renames[p] ?? p;
    add(target, fill(readFileSync(join(templateDir, p), 'utf8'), o, config));
  }

  // Parity: the finale gets its own empty document, filled from the organiser's list at T+0:30.
  const parityConfig = JSON.parse(readFileSync(join(kitRoot, 'alat/pariti/config.json'), 'utf8')) as Record<string, unknown>;
  add('alat/pariti/config.json', json({ ...parityConfig, doc: config.parityDoc }));
  add(`alat/pariti/${config.parityDoc}`, json({ versi: 1, sumber: `Organiser parity list for ${o.sasaran} (to be imported)`, item: [] }));

  // Capture allowlist: local hosts + the finale domain only, so the tool cannot open the target.
  const tangkap = JSON.parse(readFileSync(join(kitRoot, 'alat/tangkap/config.json'), 'utf8')) as { allowedHosts: string[] };
  const local = tangkap.allowedHosts.filter((h) => h === 'localhost' || h === '127.0.0.1');
  add('alat/tangkap/config.json', json({ ...tangkap, allowedHosts: [...local, o.domain], items: {} }));

  // Side by side: the finale's references are captures of the target, so none may be tracked.
  const sebelah = JSON.parse(readFileSync(join(kitRoot, 'alat/sebelah/config.json'), 'utf8')) as object;
  add('alat/sebelah/config.json', json({ ...sebelah, openLicenceReferences: [] }));

  // C04 in the new repo measures its own commits: everything after the generated root commit.
  const gerbang = JSON.parse(readFileSync(join(kitRoot, 'alat/gerbang/config.json'), 'utf8')) as { report: { commits: object } };
  add('alat/gerbang/config.json', json({ ...gerbang, report: { ...gerbang.report, commits: { ...gerbang.report.commits, since: null } } }));

  // Deploy: the kit's site-agnostic deploy.sh (config.copy) reads these; same entry labels as the kit.
  const kitSite = readFileSync(join(kitRoot, 'deploy/site.env'), 'utf8');
  add('deploy/site.env', siteEnv(siteEnvHeader(kitSite), { ...parseSiteEnv(kitSite), SITE_NAME: o.nama, SITE_HOST: o.domain }));
  add(`deploy/${o.nama}.traefik.yaml`, traefikRoute(o.nama, o.domain));

  // package.json + lock: same dependency set as the kit, so `npm ci` installs the locked versions.
  const pkg = JSON.parse(readFileSync(join(kitRoot, 'package.json'), 'utf8')) as Record<string, unknown> & { scripts: Record<string, string> };
  const scripts = Object.fromEntries(Object.entries(pkg.scripts).filter(([k]) => !config.dropScripts.includes(k)));
  add('package.json', json({ ...pkg, name: o.nama, version: '0.0.0', scripts }));
  const lock = JSON.parse(readFileSync(join(kitRoot, 'package-lock.json'), 'utf8')) as Record<string, unknown> & { packages: Record<string, Record<string, unknown>> };
  const rootPkg = lock.packages[''] ?? {};
  add('package-lock.json', json({ ...lock, name: o.nama, version: '0.0.0', packages: { ...lock.packages, '': { ...rootPkg, name: o.nama, version: '0.0.0' } } }));
  return files;
}

/** Writes the plan into an empty (or missing) folder outside the kit repo. */
export function writeProject(target: string, kitRoot: string, files: FileMap): void {
  if (insideRoot(kitRoot, target) !== null) throw new Error(`benih: ${target} is inside the kit repo; the finale lives in its own folder, with its own history`);
  if (existsSync(target) && readdirSync(target).length > 0) throw new Error(`benih: ${target} is not empty`);
  for (const [path, file] of files) {
    const full = join(target, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, file.content);
    if (file.mode) chmodSync(full, file.mode);
  }
}
