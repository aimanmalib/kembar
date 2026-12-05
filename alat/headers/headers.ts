// Reads the `add_header` lines of deploy/headers.conf so `vite preview` (and so
// every e2e run) serves the same CSP and robots headers as production nginx.
import { readFileSync } from 'node:fs';

const LINE = /^\s*add_header\s+([\w-]+)\s+"([^"]*)"(?:\s+always)?\s*;\s*$/;

export function parseHeaders(conf: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of conf.split('\n')) {
    const m = LINE.exec(line);
    if (m?.[1] && m[2] !== undefined) out[m[1]] = m[2];
  }
  return out;
}

export function readHeaders(path: string): Record<string, string> {
  return parseHeaders(readFileSync(path, 'utf8'));
}
