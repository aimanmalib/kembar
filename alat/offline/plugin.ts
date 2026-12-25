// Vite plugin: writes dist/sw.js from src/offline/, so the built site opens
// without a connection (ADR 0042). The worker gets the list of hashed files and
// a version, which is the hash of everything the build produced.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

/** The name the worker source uses for its build facts; replaced in the finished file. */
const MARK = '__OFFLINE_BUILD__';
const FILE = 'sw.js';

export interface BuildFacts {
  version: string;
  files: string[];
}

/** `contents` maps each built file to what is in it; the order does not matter. */
export function buildFacts(contents: Record<string, string | Uint8Array>): BuildFacts {
  const names = Object.keys(contents).sort();
  const hash = createHash('sha256');
  for (const name of names) hash.update(`${name}\0`).update(contents[name] ?? '').update('\0');
  return {
    version: hash.digest('hex').slice(0, 12),
    files: names.filter((name) => name.startsWith('assets/')).map((name) => `/${name}`),
  };
}

/** `enabled: false` ships a worker that removes itself and its copies from every browser that has one. */
export function offline({ enabled }: { enabled: boolean }): Plugin {
  let building = false;
  return {
    name: 'offline',
    enforce: 'post',
    config(_, { command }) {
      building = command === 'build';
      return { define: { __OFFLINE__: JSON.stringify(building && enabled) } };
    },
    buildStart() {
      if (!building) return;
      const source = enabled ? 'worker.ts' : 'off.ts';
      this.emitFile({ type: 'chunk', id: fileURLToPath(new URL(`../../src/offline/${source}`, import.meta.url)), fileName: FILE });
    },
    generateBundle(_, bundle) {
      const worker = bundle[FILE];
      if (worker?.type !== 'chunk') return this.error(`${FILE} was not built`);
      if (worker.imports.length > 0) this.error(`${FILE} must be one file, but it imports ${worker.imports.join(', ')}`);
      if (!enabled) return;
      if (worker.code.split(MARK).length !== 2) this.error(`${FILE} must use ${MARK} exactly once`);
      const contents = Object.fromEntries(Object.values(bundle).map((f) => [f.fileName, f.type === 'chunk' ? f.code : f.source]));
      worker.code = worker.code.replace(MARK, () => JSON.stringify(buildFacts(contents)));
    },
  };
}
