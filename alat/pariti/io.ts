// File loading for the parity kit (the only module that touches the disk).

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './schema.ts';
import type { ParityConfig, ParityDoc } from './schema.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_CONFIG = join(HERE, 'config.json');
/** Parity document named by config.json "doc" (the finale seed points it at its own file). */
export const DEFAULT_DOC = join(HERE, loadConfig().doc ?? 'latihan.json');

export function loadConfig(path: string = DEFAULT_CONFIG): ParityConfig {
  return JSON.parse(readFileSync(path, 'utf8')) as ParityConfig;
}

export function loadDoc(path: string, config: ParityConfig): { doc: ParityDoc | null; errors: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return { doc: null, errors: [`${path}: ${(error as Error).message}`] };
  }
  const errors = validate(raw, config);
  return { doc: errors.length === 0 ? (raw as ParityDoc) : null, errors };
}
