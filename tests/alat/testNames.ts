// The names of the tests in this repo, for the pages in docs/ that name them.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/** Names of the tests a file runs; a skipped or commented-out test is not one. */
export function namesIn(file: string): string[] {
  if (!/^(e2e|tests)\/.+\.(spec|test)\.ts$/.test(file) || !existsSync(file)) return [];
  return [...readFileSync(file, 'utf8').matchAll(/^[ \t]*(?:test|it)\((['"`])(.+?)\1,/gm)].map((m) => m[2]!);
}

/** Every test name in `e2e/` and `tests/`, once for each time it is used. */
export function allNames(): string[] {
  return ['e2e', 'tests'].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' }).flatMap((file) => namesIn(`${dir}/${file}`)),
  );
}
