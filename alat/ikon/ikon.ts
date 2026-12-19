// Icon subset (PRD K7): Material Symbols (Apache-2.0) path data taken from the
// official npm package — never from the target site. One <path d> per icon.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type IconConfig = { package: string; style: string; viewBox: string; out: string; names: string[] };
export type IconSet = { source: string; viewBox: string; paths: Record<string, string> };

const PATH = /<path d="([^"]+)"\s*\/>/g;

/** The single path of one icon file; throws when the file holds anything else. */
export function pathOf(svg: string, name: string): string {
  const found = [...svg.matchAll(PATH)].map((m) => m[1] as string);
  if (found.length !== 1) throw new Error(`icon ${name}: expected one <path>, found ${found.length}`);
  return found[0] as string;
}

export function buildSet(config: IconConfig, packageDir: string, version: string): IconSet {
  const paths: Record<string, string> = {};
  for (const name of config.names) {
    paths[name] = pathOf(readFileSync(join(packageDir, config.style, `${name}.svg`), 'utf8'), name);
  }
  return { source: `${config.package}@${version} ${config.style} (Apache-2.0)`, viewBox: config.viewBox, paths };
}
