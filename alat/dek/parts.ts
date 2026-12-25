// The list of main components (src/data/parts.json) for the deck and NOTES.md.
import { readFileSync } from 'node:fs';

export type Part = { name: string; file: string; in: string[]; state: string[] };
export type Parts = { states: Record<string, { color: string; label: string }>; parts: Part[] };

export const readParts = () => JSON.parse(readFileSync('src/data/parts.json', 'utf8')) as Parts;

const START = '<!-- parts:start -->\n';
const END = '<!-- parts:end -->';

export function partsTable({ states, parts }: Parts): string {
  const rows = parts.map((p) => {
    const reads = p.state.map((s) => states[s]?.label ?? s).join('; ');
    return `| [\`${p.name}\`](${p.file}) | ${p.in.join(', ') || 'The page'} | ${reads} |`;
  });
  return ['| Component | Drawn by | State it reads |', '|---|---|---|', ...rows, ''].join('\n');
}

/** The page with its table of parts replaced; the markers must be there. */
export function withPartsTable(page: string, parts: Parts): string {
  const from = page.indexOf(START);
  const to = page.indexOf(END);
  if (from < 0 || to < from) throw new Error('dek: no place for the table of parts');
  return page.slice(0, from + START.length) + partsTable(parts) + page.slice(to);
}
