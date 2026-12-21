// README parity table (PRD K11, K15): rendered from laporan/pariti.json and
// written between two markers by `npm run laporan`, never by hand. Pure functions.

export interface ParityCategoryRow {
  id: string;
  name: string;
  weight: number;
  items: number;
  counted: number;
  passed: number;
  ratio: number | null;
}

export interface ParityReportLike {
  dijana: string;
  categories: ParityCategoryRow[];
  percent: number | null;
  coverage: number;
  items: number;
  counted: number;
  passed: number;
}

const pct = (ratio: number | null): string => (ratio === null ? 'not counted' : `${Math.round(ratio * 1000) / 10} %`);

/** Markdown table + one summary line. Same input, same text (no clock read here). */
export function renderParityTable(r: ParityReportLike): string {
  const rows = r.categories.map((c) => `| ${c.id} ${c.name} | ${c.weight} | ${c.items} | ${c.counted} | ${c.passed} | ${pct(c.ratio)} |`);
  const overall = r.percent === null ? 'not counted yet' : `${r.percent} %`;
  return [
    '| Category | Weight | Items | Counted | Passed | Passed / counted |',
    '|---|---:|---:|---:|---:|---:|',
    ...rows,
    '',
    `Weighted parity: **${overall}** over ${r.coverage} % of the category weight ` +
      `(${r.passed} of ${r.counted} counted items pass; ${r.items} items in total). Generated ${r.dijana.slice(0, 16).replace('T', ' ')} UTC.`,
  ].join('\n');
}

/** Replaces the text between the markers; null when either marker is missing or out of order. */
export function replaceBetween(text: string, start: string, end: string, body: string): string | null {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a + start.length);
  if (a === -1 || b === -1) return null;
  return `${text.slice(0, a + start.length)}\n${body}\n${text.slice(b)}`;
}

/** The text currently between the markers (trimmed), or null. */
export function between(text: string, start: string, end: string): string | null {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a + start.length);
  return a === -1 || b === -1 ? null : text.slice(a + start.length, b).trim();
}

/** C03: every required string is in the README and every companion file exists. */
export function readmeHolds(text: string, mustContain: string[], filesExist: boolean[]): boolean {
  return mustContain.every((s) => text.includes(s)) && filesExist.every(Boolean);
}
