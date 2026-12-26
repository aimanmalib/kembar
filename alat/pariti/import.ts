// Import a pasted or transcribed checklist into parity items.
// Accepts one item per line ("V01: Header height") or inline lists separated by
// "·" (the style of our planning notes). Markdown bold group headers ("**V (35 %)**") and
// list markers are dropped. Unknown category letters are ignored.

import type { ParityConfig, ParityItem } from './schema.ts';

export interface ImportOptions {
  viewport?: string[];
  status?: string;
}

// No lookbehind: Safari before 16.4 cannot parse it, and one such pattern stops the whole script.
// The boundary is captured in group 1 instead.
const TOKEN_RE = /(^|[^A-Za-z0-9])([A-Z])(\d{2})(?![A-Za-z0-9])\s*[:\-–—.]?\s+/g;

function clean(text: string): string {
  return text
    .replace(/\*\*[^*]*\*\*/g, ' ')
    .replace(/^\s*[-*•]\s+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimSegment(segment: string): string {
  return segment.replace(/^[\s·;,]+/, '').replace(/[\s·;,.]+$/, '').trim();
}

export function importText(text: string, config: ParityConfig, options: ImportOptions = {}): ParityItem[] {
  const flat = clean(text);
  const hits: { id: string; kategori: string; start: number; end: number }[] = [];
  for (const m of flat.matchAll(TOKEN_RE)) {
    const boundary = m[1] ?? '';
    const kategori = m[2] ?? '';
    if (!(kategori in config.categories)) continue;
    const start = (m.index ?? 0) + boundary.length;
    hits.push({ id: `${kategori}${m[3] ?? ''}`, kategori, start, end: (m.index ?? 0) + m[0].length });
  }

  const viewport = options.viewport ?? [Object.keys(config.viewports)[0] ?? 'desktop'];
  const status = options.status ?? config.statuses[0] ?? 'todo';
  const items: ParityItem[] = [];
  const seen = new Set<string>();
  hits.forEach((hit, index) => {
    const next = hits[index + 1];
    const keterangan = trimSegment(flat.slice(hit.end, next ? next.start : flat.length));
    if (keterangan === '' || seen.has(hit.id)) return;
    seen.add(hit.id);
    items.push({
      id: hit.id,
      kategori: hit.kategori,
      berat: 1,
      keterangan,
      viewport: [...viewport],
      status,
      bukti: { e2e: [], kita: [], rujukan: [] },
    });
  });
  return items;
}
