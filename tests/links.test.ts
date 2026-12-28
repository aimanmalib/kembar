import { describe, expect, it, vi } from 'vitest';
import { linkParts, linksIn, shortAddress } from '../src/notes/links.ts';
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

  it.each([
    ['a short one only loses https://', 'https://example.com/bus', 'example.com/bus'],
    ['no path', 'https://example.com', 'example.com'],
    ['www. and http:// are kept', 'http://www.example.com/a', 'http://www.example.com/a'],
    ['exactly 28 characters', `https://example.com/${'a'.repeat(16)}`, `example.com/${'a'.repeat(16)}`],
    ['a short one keeps its folders', 'https://example.com/a/b/c', 'example.com/a/b/c'],
    ['a long file name keeps its ending', 'https://github.com/aimanmalib/kembar/blob/main/docs/HARDEST-WORKFLOW.md', 'github.com/…/HARDEST-WORK….md'],
    ['a long one keeps its site and last part', 'https://github.com/aimanmalib/kembar/blob/main/src/store/ops.ts', 'github.com/…/ops.ts'],
    ['a long http one still says so', 'http://example.com/a/long/way/down/to/page', 'http://example.com/…/page'],
    ['a folder', 'https://example.com/a/long/way/down/to/folder/', 'example.com/…/folder/'],
    ['a query is part of the last part', 'https://maps.example.com/maps/search?q=kuala+terengganu', 'maps.example.com/…/search?q=kuala+…'],
    ['a slash in a query is not a folder', 'https://example.com/go?to=https://example.org/a/b', 'example.com/go?to=https://e…'],
    ['a query without a path', 'https://kembar.sasateguh.com/?dossier', 'kembar.sasateguh.com/?dossier'],
    ['a long last part is cut', `https://example.com/${'timetable-'.repeat(20)}end`, 'example.com/timetable-timet…'],
    ['a long site is shown whole', `https://${'a'.repeat(30)}.example.com/x/y`, `${'a'.repeat(30)}.example.com/x/y`],
    ['a name before @ is not the site', 'https://bank.example.com@example.org/some/long/way/in', 'example.org/…/in'],
  ])('shows an address on a card: %s', (_, address, shown) => {
    expect(shortAddress(address)).toBe(shown);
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
