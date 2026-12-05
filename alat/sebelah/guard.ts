// Clean-room guard (PRD K6): reference captures are third-party material and
// must never sit where git could pick them up. A reference folder inside the
// repo is accepted only when git ignores it and tracks nothing under it; the
// output folder (which receives copies of the references) obeys the same rule.

import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

export type GitRunner = (root: string, args: string[]) => { status: number | null; stdout: string };

/** Runs git with every GIT_* variable removed, so a hook's GIT_DIR cannot point it at another repo. */
export const runGit: GitRunner = (root, args) => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', env });
  return { status: r.status, stdout: r.stdout ?? '' };
};

function real(path: string): string {
  return existsSync(path) ? realpathSync(path) : resolve(path);
}

/** Path of `target` relative to `root`, or null when it lies outside. */
export function insideRoot(root: string, target: string): string | null {
  const rel = relative(real(root), real(target));
  if (rel === '') return '.';
  return rel.startsWith('..') || isAbsolute(rel) ? null : rel;
}

/** Throws unless `target` is outside `root` or is a git-ignored, untracked folder inside it. */
export function assertPrivate(root: string, target: string, what: string, git: GitRunner = runGit): void {
  const rel = insideRoot(root, target);
  if (rel === null) return;
  if (git(root, ['rev-parse', '--is-inside-work-tree']).status !== 0) {
    throw new Error(`sebelah: ${what} ${target} is inside ${root}, which is not a git work tree — keep it outside the repo (K6)`);
  }
  // Ask about `rel/`: a directory-only pattern such as `laporan/sebelah/` does not
  // match a folder that does not exist yet unless the path says it is a folder.
  if (rel === '.' || git(root, ['check-ignore', '-q', '--', `${rel}/`]).status !== 0) {
    throw new Error(`sebelah: ${what} ${target} is inside the repo and not ignored by git — use a git-ignored folder such as dalaman/rujukan/ (K6)`);
  }
  if (git(root, ['ls-files', '--', rel]).stdout.trim() !== '') {
    throw new Error(`sebelah: ${what} ${target} holds files tracked by git — reference captures never enter git (K6)`);
  }
}
