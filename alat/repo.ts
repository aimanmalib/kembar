// The clone that a kit tool works on (ADR 0055). The tools live in this repository only. `--repo <folder>`
// points one of them at another repository, such as the finale's: relative paths then start there.

import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DOC } from './pariti/io.ts';

export const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Takes `name <value>` out of `args`. */
export function takeFlag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const [, value] = args.splice(at, 2);
  return value;
}

/** Takes `--repo` out of `args`; without it, the kit's own repository. */
export function takeRepo(args: string[], fallback: string = KIT): string {
  if (!args.includes('--repo')) return fallback;
  const value = takeFlag(args, '--repo');
  if (!value || !existsSync(resolve(value))) throw new Error(`--repo: no folder ${value ?? '(no value)'}`);
  return resolve(value);
}

/** Takes `--doc` out of `args`. Another repository must name its own checklist, so it is never scored on the rehearsal's. */
export function takeDoc(args: string[], root: string): string {
  const value = takeFlag(args, '--doc');
  if (value) return resolve(root, value);
  if (root !== KIT) throw new Error('--repo needs --doc <checklist.json>, a path in that repository');
  return DEFAULT_DOC;
}
