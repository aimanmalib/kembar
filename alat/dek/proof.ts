// Four live projects side by side for the proof slide: a picture of the running
// site, its name, one sentence and the result. The words are `proof` in
// deck/rajah.json, the pictures come from `npm run pictures` (ADR 0053).
import type { Input } from './figures.ts';
import { box, figure, H, pick, picture, text, W, wrap } from './svg.ts';

/** The links under this figure make it smaller, so its text is larger than in the others. */
const TEXT = 30;
const LINE = 38;
const GAP = 24;
const PAD = 18;
/** Characters that fit across one card, and in its bold result. */
const MAX = 22;
const MAX_BOLD = 20;
const SENTENCE_LINES = 4;
const RESULT_LINES = 4;

export function proofCards({ words, tokens, proof }: Pick<Input, 'words' | 'tokens' | 'proof'>): string {
  const width = (W - GAP * (words.proof.length - 1)) / words.proof.length;
  const outline = pick(tokens, '--k-muted');
  const parts = words.proof.flatMap(({ name, commits, sentence, result }, i) => {
    const x = i * (width + GAP);
    const png = proof[name];
    if (!png) throw new Error(`dek: no picture of ${name}`);
    const shot = picture(x, 0, width, png);
    const said = wrap(sentence, MAX);
    const won = result ? wrap(result, MAX_BOLD) : [];
    // A card without a result may use those lines for its sentence.
    const room = result ? SENTENCE_LINES : SENTENCE_LINES + RESULT_LINES;
    if (said.length > room || won.length > RESULT_LINES) throw new Error(`dek: too many words on the card of ${name}`);
    const top = shot.height + 46;
    if (commits.length > MAX) throw new Error(`dek: too many words on the card of ${name}`);
    const last = H - PAD - 6;
    if (top + 80 + (SENTENCE_LINES + RESULT_LINES - 1) * LINE > last) throw new Error(`dek: the picture of ${name} is too tall`);
    return [
      // A tint marks a project that won something.
      box(x + 1, 1, width - 2, H - 2, { fill: pick(tokens, result ? '--k-note-yellow' : '--k-bg'), radius: 0 }),
      shot.svg,
      text(x + PAD, top, name, { size: 38, bold: true }),
      text(x + PAD, top + 40, commits, { size: TEXT, fill: outline }),
      ...said.map((l, n) => text(x + PAD, top + 80 + n * LINE, l, { size: TEXT })),
      ...won.map((l, n) => text(x + PAD, last - (won.length - 1 - n) * LINE, l, { size: TEXT, bold: true })),
      box(x + 1, 1, width - 2, H - 2, { stroke: outline, radius: 0 }),
    ];
  });
  return figure('Four live projects and their results', tokens, parts);
}
