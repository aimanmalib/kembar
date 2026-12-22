import { describe, expect, it, vi } from 'vitest';
import { linkParts, linksIn } from '../src/notes/links.ts';
import { emptyQuery, facets, readQuery, search } from '../src/notes/search.ts';
import { note } from './fixtures/notes.ts';

const hrefs = (text: string) => linkParts(text).flatMap((p) => (p.href ? [p.href] : []));
const list = (...texts: string[]) => ({ kind: 'list' as const, items: texts.map((text, i) => ({ id: String(i), text, checked: false })) });

describe('links in note text (ADR 0029)', () => {
  it('finds http, https and www addresses and leaves the text whole', () => {
    const text = 'Map: https://example.com/a?b=1#c and\nwww.example.org, then http://example.net.';
    expect(hrefs(text)).toEqual(['https://example.com/a?b=1#c', 'https://www.example.org/', 'http://example.net/']);
    expect(linkParts(text).map((p) => p.text).join('')).toBe(text);
  });

  it('leaves out the punctuation of the sentence, keeps brackets that belong to the address', () => {
    expect(hrefs('(see https://example.com/x).')).toEqual(['https://example.com/x']);
    expect(hrefs('https://example.com/Kite_(toy)!')).toEqual(['https://example.com/Kite_(toy)']);
    expect(hrefs('[https://example.com/x]')).toEqual(['https://example.com/x']);
  });

  it('links nothing that is not a web address', () => {
    for (const text of ['', 'Pack charger. Try teow', 'www.', 'www.x', 'https://', 'http://x', 'javascript:alert(1)', 'data:text/html,x', 'me@www.example.com', 'ftp://example.com']) {
      expect(hrefs(text), text).toEqual([]);
      expect(linkParts(text).map((p) => p.text).join('')).toBe(text);
    }
  });

  it('lists each address of a note once, list items included', () => {
    expect(linksIn(list('https://example.com', 'Milk', 'again https://example.com/ www.example.org')).map((l) => l.href)).toEqual([
      'https://example.com/',
      'https://www.example.org/',
    ]);
  });

  it('works in a browser without URL.canParse (Safari before 17), also for a broken address', () => {
    const canParse = vi.spyOn(URL, 'canParse');
    Object.assign(URL, { canParse: undefined });
    try {
      expect(hrefs('https://example.com/x and https://[broken')).toEqual(['https://example.com/x']);
    } finally {
      canParse.mockRestore();
    }
    expect(URL.canParse('https://example.com')).toBe(true);
  });

  it('backs the URLs search filter (H09)', () => {
    const notes = [
      note('t', { body: { kind: 'text', text: 'see https://example.com' } }),
      note('l', { body: list('www.example.org') }),
      note('n', { body: { kind: 'text', text: 'none' } }),
      note('x', { body: { kind: 'text', text: 'https://example.com' }, trashedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const q = readQuery(new URLSearchParams('type=urls'));
    expect(q).toEqual({ ...emptyQuery, type: 'urls' });
    expect(search(notes, [], q).map((n) => n.id)).toEqual(['t', 'l']);
    expect(facets(notes, [], []).types).toEqual(['lists', 'urls']);
    expect(facets(notes.slice(2), [], []).types).toEqual([]);
  });
});
