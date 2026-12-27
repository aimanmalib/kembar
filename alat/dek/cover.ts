// The cover: the running clone on a desktop and on a phone, with the three
// results as notes beside it. The results are `cover` in deck/rajah.json and are
// compared with docs/PROOF.md; the pictures are the README's own (ADR 0054).
import type { Input } from './figures.ts';
import { box, figure, H, pick, picture, text, W, wrap } from './svg.ts';

const BAR = 48;
/** The links under this figure make it smaller, so its text is larger than in the others. */
const TEXT = 31;
const DESKTOP = { x: 4, y: 104, width: 830 };
const PHONE = { x: 660, width: 270, bezel: 12, radius: 34 };
const NOTE = { x: 980, gap: 24, pad: 24 };
const RESULT = 38;
const RESULT_LINE = 46;
const EVENT_LINE = 38;
/** Characters on one line of a note: the bold result, and the event under it. */
const MAX_RESULT = 18;
const MAX_EVENT = 25;

export function cover({ words, tokens, desktop, phone, site }: Pick<Input, 'words' | 'tokens' | 'desktop' | 'phone' | 'site'>): string {
  const t = (name: string) => pick(tokens, name);
  const wide = picture(DESKTOP.x, DESKTOP.y + BAR, DESKTOP.width, desktop);
  const tall = picture(PHONE.x, 0, PHONE.width, phone);
  const top = H - tall.height - PHONE.bezel - 4;
  if (top < PHONE.bezel) throw new Error('dek: the phone picture is too tall for the cover');
  const parts = [
    box(DESKTOP.x, DESKTOP.y, DESKTOP.width, BAR + 20, { fill: t('--k-search-bg'), radius: 12 }),
    text(DESKTOP.x + 24, DESKTOP.y + 33, site, { size: TEXT }),
    wide.svg,
    box(PHONE.x - PHONE.bezel, top - PHONE.bezel, PHONE.width + 2 * PHONE.bezel, tall.height + 2 * PHONE.bezel, { fill: t('--k-fg'), stroke: t('--k-muted'), radius: PHONE.radius }),
    `<clipPath id="screen"><rect x="${PHONE.x}" y="${top}" width="${PHONE.width}" height="${tall.height}" rx="${PHONE.radius - PHONE.bezel}"/></clipPath>`,
    `<g clip-path="url(#screen)">${picture(PHONE.x, top, PHONE.width, phone).svg}</g>`,
  ];
  const height = (H - 8 - NOTE.gap * (words.cover.length - 1)) / words.cover.length;
  words.cover.forEach((won, i) => {
    const cut = won.lastIndexOf(', ');
    if (cut < 0) throw new Error(`dek: "${won}" needs a result and an event`);
    const result = wrap(won.slice(0, cut), MAX_RESULT);
    const event = wrap(won.slice(cut + 2), MAX_EVENT);
    const y = 4 + i * (height + NOTE.gap);
    if (2 * NOTE.pad + result.length * RESULT_LINE + event.length * EVENT_LINE > height) throw new Error(`dek: too many words in "${won}"`);
    parts.push(box(NOTE.x, y, W - NOTE.x - 4, height, { fill: t('--k-note-yellow'), radius: 12 }));
    result.forEach((l, n) => parts.push(text(NOTE.x + NOTE.pad, y + NOTE.pad + 32 + n * RESULT_LINE, l, { size: RESULT, bold: true })));
    event.forEach((l, n) => parts.push(text(NOTE.x + NOTE.pad, y + height - NOTE.pad - (event.length - 1 - n) * EVENT_LINE, l, { size: TEXT })));
  });
  return figure('Kembar on a desktop and on a phone', tokens, parts, t('--k-fg'));
}
