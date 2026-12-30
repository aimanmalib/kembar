// Sentences of about.json: {name} takes a value, `key` is a key to press and
// [words](/path) a link inside the app. Pure, so a test can read every sentence.
export type Piece = { kind: 'text' | 'key'; text: string } | { kind: 'link'; text: string; to: string };

export type Values = Record<string, number | string>;

/** Puts the values in. A sentence that names a value nobody gave is a mistake, not a blank. */
export function fill(text: string, values: Values): string {
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`about: no value for {${name}} in "${text}"`);
    return typeof value === 'number' ? value.toLocaleString('en') : value;
  });
}

export function pieces(text: string): Piece[] {
  return text.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/).flatMap((part): Piece[] => {
    if (!part) return [];
    if (part.startsWith('`')) return [{ kind: 'key', text: part.slice(1, -1) }];
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return [link ? { kind: 'link', text: link[1] as string, to: link[2] as string } : { kind: 'text', text: part }];
  });
}

/** Zero of something reads "No …" at the start of a sentence. */
export const countOrNo = (n: number): number | string => (n === 0 ? 'No' : n);

/** How long a run took: whole milliseconds below `secondsFrom`, else seconds with one decimal. */
export function duration(ms: number, words: { short: string; long: string }, secondsFrom: number): string {
  const whole = Math.round(ms);
  return whole < secondsFrom ? fill(words.short, { ms: whole }) : fill(words.long, { s: Number((ms / 1000).toFixed(1)) });
}

/** The seed typed by a visitor, or null when it is not a whole number within the limit. */
export function readSeed(text: string, max: number): number | null {
  const n = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  return n <= max ? n : null;
}
