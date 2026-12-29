// Turns docs/ROUND-1.md into the notes of `/?dossier`. config.json says which
// passage goes on which note, by its first and last words; the text itself is
// always copied from the dossier, never typed here.
import { readFileSync } from 'node:fs';
import type { Seed, SeedNote } from '../../src/data/seed.ts';

export const SOURCE = 'docs/ROUND-1.md';
export const OUT = 'src/data/dossier.json';

type Span = { from: string; to: string };
/** `also`: a second passage of the dossier, on its own lines after the first. */
type Passage = Span & { title: string; also?: Span; proof: string; pinned?: boolean; picture?: { src: string; alt: string } };
export type DossierConfig = {
  maxWords: number;
  /** Repository paths in `proof` get this in front. */
  repo: string;
  /** The one note that is not from the dossier: what this is, and where to look. */
  start: { title: string; text: string; proof: string };
  /** One label for each official criterion, in the order of the drawer. */
  criteria: Record<string, { color: string }>;
  /** In the order of the grid. */
  notes: (Passage & { criterion: string })[];
};

export const readConfig = () => JSON.parse(readFileSync('alat/dossier/config.json', 'utf8')) as DossierConfig;

/** Line ends without the two spaces that Markdown uses for a line break. */
export const plain = (markdown: string) => markdown.replace(/[ \t]+$/gm, '');

export const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** The text from the first words to the last ones. Words that are missing, or there twice, are a mistake. */
export function passage(source: string, { title, from, to }: Pick<Passage, 'title' | 'from' | 'to'>): string {
  const start = source.indexOf(from);
  if (start < 0) throw new Error(`dossier: "${title}" starts with words the dossier does not have: ${from}`);
  if (source.indexOf(from, start + 1) >= 0) throw new Error(`dossier: "${title}" starts with words that are there twice: ${from}`);
  const end = source.indexOf(to, start);
  if (end < 0) throw new Error(`dossier: "${title}" ends with words the dossier does not have after its start: ${to}`);
  return source.slice(start, end + to.length);
}

/** What a note takes from the dossier: one passage, or two that do not follow each other there. */
export const passagesOf = (source: string, { title, from, to, also }: Pick<Passage, 'title' | 'from' | 'to' | 'also'>): string[] =>
  [{ from, to }, ...(also ? [also] : [])].map((span) => passage(source, { title, ...span }));

/** Width and height, from the header of a PNG in `public/`. */
function sizeOf(src: string): { width: number; height: number } {
  const head = readFileSync(`public${src}`);
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

export function buildDossier(markdown: string, config: DossierConfig): Seed {
  const source = plain(markdown);
  const note = (title: string, text: string, proof: string, rest: Partial<SeedNote>): SeedNote => {
    const link = /^https:/.test(proof) ? proof : `${config.repo}${proof}`;
    const made = { title, text: `${text}\n${link}`, ...rest };
    const words = wordsIn(`${title} ${made.text}`);
    if (words > config.maxWords) throw new Error(`dossier: "${title}" has ${words} words, more than ${config.maxWords}`);
    return made;
  };
  return {
    labels: Object.keys(config.criteria),
    notes: [
      note(config.start.title, config.start.text, config.start.proof, { pinned: true }),
      ...config.notes.map((n) => {
        const criterion = config.criteria[n.criterion];
        if (!criterion) throw new Error(`dossier: "${n.title}" has an unknown criterion: ${n.criterion}`);
        return note(n.title, passagesOf(source, n).join('\n'), n.proof, {
          ...(n.pinned && { pinned: true }),
          labels: [n.criterion],
          color: criterion.color,
          ...(n.picture && { picture: { src: n.picture.src, ...sizeOf(n.picture.src), alt: n.picture.alt } }),
        });
      }),
    ],
  };
}

export const asFile = (seed: Seed) => `${JSON.stringify(seed, null, 2)}\n`;
