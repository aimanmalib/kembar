// Web addresses inside note text (ADR 0029): which parts of a text are links,
// and which addresses a note holds. Pure; no lookbehind (older Safari).
import rules from '../data/rules.json';
import type { NoteBody } from '../store/model.ts';

export type LinkPart = { text: string; href?: string };

const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"]+/gi;
/** Punctuation that ends a sentence rather than an address. */
const TAIL = /[.,;:!?'*_~\u2026\u2019\u201d]$/;
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

const count = (s: string, c: string) => s.split(c).length - 1;

/** Drops closing punctuation; a closing bracket stays when the address opened it. */
function trimmed(raw: string): string {
  let s = raw;
  for (;;) {
    const last = s.slice(-1);
    const open = PAIRS[last];
    if (TAIL.test(s) || (open !== undefined && count(s, last) > count(s, open))) s = s.slice(0, -1);
    else return s;
  }
}

/** The address to open, or null when the text is not a usable web address. */
function hrefOf(text: string): string | null {
  const full = /^www\./i.test(text) ? `https://${text}` : text;
  let url: URL;
  try {
    url = new URL(full); // not URL.canParse: Safari before 17 has none, and one saved address then blanks the app
  } catch {
    return null;
  }
  // "www.", "www.x" and "http://x" are words being typed, not addresses; localhost is one.
  const parts = url.hostname.split('.').filter(Boolean);
  const enough = /^www\./i.test(text) ? 3 : 2;
  return parts.length >= enough || url.hostname === 'localhost' ? url.href : null;
}

/** The text cut into plain and linked parts; joined together they are the text again. */
export function linkParts(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let from = 0;
  for (const m of text.matchAll(ADDRESS)) {
    // Part of a longer word, such as an e-mail address: not a link.
    if (m.index > 0 && /[\p{L}\p{N}@._-]/u.test(text.charAt(m.index - 1))) continue;
    const shown = trimmed(m[0]);
    const href = hrefOf(shown);
    if (!href) continue;
    if (m.index > from) parts.push({ text: text.slice(from, m.index) });
    parts.push({ text: shown, href });
    from = m.index + shown.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

/** The start of a long name, and its file ending when it has one: `HARDEST-WORK….md`. */
function cut(name: string, max: number): string {
  const letters = Array.from(name);
  if (letters.length <= max) return name;
  const ending = /\.[a-z0-9]{1,5}$/i.exec(name)?.[0] ?? '';
  return `${letters.slice(0, max - 1 - ending.length).join('')}…${ending}`;
}

/** An address as a card shows it: without `https://`, and a long one as its site and its last part.
    The site is never cut, and a name placed before an `@` is not shown as the site. */
export function shortAddress(address: string): string {
  const plain = address.replace(/^https:\/\//i, '');
  const [, scheme = '', site = '', path = '', query = ''] = /^(http:\/\/)?([^/\\?#]*)([^?#]*)(.*)$/i.exec(plain) ?? [];
  if (plain.length <= rules.linkMaxLength) return plain;
  const last = /[^/\\]+[/\\]?$/.exec(path)?.[0] ?? '';
  const between = path.length - last.length > 1 ? '/…/' : path ? '/' : '';
  const short = `${scheme}${site.slice(site.lastIndexOf('@') + 1)}${between}${cut(last + query, rules.linkLastPartMaxLength)}`;
  return short.length < plain.length ? short : plain;
}

/** Every different address in a note's body, in reading order. */
export function linksIn(body: NoteBody): { text: string; href: string }[] {
  const texts = body.kind === 'text' ? [body.text] : body.items.map((i) => i.text);
  const found = new Map<string, string>();
  for (const p of texts.flatMap(linkParts)) if (p.href && !found.has(p.href)) found.set(p.href, p.text);
  return [...found].map(([href, text]) => ({ href, text }));
}
