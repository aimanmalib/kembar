// Small SVG writer for the deck diagrams: text, boxes and arrows in the
// product's own colours and typeface. The result is one line per file.
import { readFileSync } from 'node:fs';

// About the size a diagram has on a 1920 px slide (one-line title and lead, no
// caption), so one unit is about one pixel there. e2e/deck.spec.ts measures it.
export const W = 1424;
export const H = 801;
/** Smallest text a diagram may carry: 24 px on the slide, with room for rounding. */
const MIN_TEXT = 24.5;

const FONT = 'node_modules/@fontsource/roboto/files/roboto-latin-';

/** Every value of the light theme in tokens.css, with var() resolved. */
export function readTokens(css: string): Record<string, string> {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const root = /:root\s*\{([^}]*)\}/.exec(plain)?.[1] ?? '';
  const raw: Record<string, string> = {};
  for (const m of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw[m[1] as string] = (m[2] as string).trim();
  const resolve = (v: string): string => v.replace(/var\((--[\w-]+)\)/g, (_, name: string) => resolve(raw[name] ?? ''));
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, resolve(v)]));
}

/** A token that must exist, so a renamed token stops the build instead of drawing nothing. */
export function pick(tokens: Record<string, string>, name: string): string {
  const v = tokens[name];
  if (!v) throw new Error(`dek: token ${name} is not in tokens.css`);
  return v;
}

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export type TextStyle = { size?: number; bold?: boolean; fill?: string; anchor?: 'start' | 'middle' | 'end' };

export function text(x: number, y: number, s: string, { size = 28, bold, fill, anchor }: TextStyle = {}): string {
  if (size < MIN_TEXT) throw new Error(`dek: "${s}" is ${size} px, below ${MIN_TEXT}`);
  const extra = `${bold ? ' font-weight="500"' : ''}${fill ? ` fill="${fill}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''}`;
  return `<text x="${x}" y="${y}" font-size="${size}"${extra}>${esc(s)}</text>`;
}

export type BoxStyle = { fill?: string; stroke?: string; radius?: number; dash?: boolean; shadow?: boolean };

export function box(x: number, y: number, w: number, h: number, style: BoxStyle = {}): string {
  const { fill = 'none', stroke = 'none', radius = 10, dash, shadow } = style;
  const extra = `${dash ? ' stroke-dasharray="8 8"' : ''}`;
  const rect = (dx: number, dy: number, grow: number, f: string, s: string) =>
    `<rect x="${x + dx - grow}" y="${y + dy - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" rx="${radius + grow}" fill="${f}" stroke="${s}" stroke-width="2"${extra}/>`;
  // Stacked soft rectangles, not a filter: a filter would turn the PDF page into a bitmap.
  const under = shadow ? [8, 6, 4, 2].map((g) => `<g opacity="0.05">${rect(0, 8, g, '#000', 'none')}</g>`).join('') : '';
  return under + rect(0, 0, 0, fill, stroke);
}

export function line(points: [number, number][], stroke: string, arrow = false): string {
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  const path = `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  if (!arrow) return path;
  const [x2, y2] = points.at(-1) as [number, number];
  const [x1, y1] = points.at(-2) as [number, number];
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return `${path}<path d="M0 0L-16 -9L-16 9Z" fill="${stroke}" transform="translate(${x2} ${y2}) rotate(${angle})"/>`;
}

/** A PNG placed at its own proportions; `width` is on the slide. */
export function picture(x: number, y: number, width: number, png: Buffer): { svg: string; height: number } {
  const height = Math.round((width * png.readUInt32BE(20)) / png.readUInt32BE(16));
  const svg = `<image x="${x}" y="${y}" width="${width}" height="${height}" href="data:image/png;base64,${png.toString('base64')}"/>`;
  return { svg, height };
}

/** Words broken into lines of at most `max` characters. */
export function wrap(s: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of s.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** A whole figure with Roboto inside it: an image cannot use the page's fonts. */
export function figure(title: string, tokens: Record<string, string>, parts: string[], paper = pick(tokens, '--k-bg')): string {
  const face = (weight: number) =>
    `@font-face{font-family:Roboto;font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`${FONT}${weight}-normal.woff2`).toString('base64')}) format('woff2')}`;
  // No ligatures: Chromium's PDF gives a joined "fi" no letters, so "first" is copied as "\0rst".
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Roboto" fill="${pick(tokens, '--k-fg')}" style="font-variant-ligatures:none">` +
    `<title>${esc(title)}</title><style>${face(400)}${face(500)}</style>` +
    `<rect width="${W}" height="${H}" fill="${paper}"/>${parts.join('')}</svg>\n`
  );
}
