// `/?dossier`: its notes are the Round 1 dossier word for word, and no link in
// the app leaves them for the visitor's own notes by accident.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { asFile, buildDossier, OUT, passage, passagesOf, plain, readConfig, SOURCE, wordsIn, type DossierConfig } from '../../alat/dossier/dossier.ts';
import { asksForDossier, sideIn, withWord } from '../../src/app/dossier.ts';
import { checkSeed, type Seed } from '../../src/data/seed.ts';

const source = readFileSync(SOURCE, 'utf8');
const seed = JSON.parse(readFileSync(OUT, 'utf8')) as Seed;
const config = readConfig();

describe('the dossier as notes', () => {
  it('is what the dossier says today (npm run dossier after a change)', () => {
    expect(readFileSync(OUT, 'utf8') === asFile(buildDossier(source, config)), `${OUT} is out of date`).toBe(true);
  });

  it('copies every note but the first from the dossier, word for word', () => {
    expect(() => checkSeed(seed)).not.toThrow();
    for (const [i, { title, text = '' }] of seed.notes.slice(1).entries()) {
      const body = text.split('\n').slice(0, -1).join('\n');
      const parts = passagesOf(plain(source), config.notes[i]!);
      expect(parts.join('\n'), title).toBe(body);
      for (const part of parts) expect(plain(source).includes(part), title).toBe(true);
      expect(wordsIn(body), title).toBeGreaterThan(5);
    }
  });

  it('has the four official criteria as labels, each on some notes, and one label on each note but the first', () => {
    expect(seed.labels).toEqual(['Architectural Clarity', 'Builder Profile & Proof', 'Edge-Case Thinking', 'Stack & Squad Fit']);
    expect(seed.notes[0]).toMatchObject({ title: config.start.title, pinned: true });
    for (const n of seed.notes.slice(1)) expect(n.labels, n.title).toHaveLength(1);
    for (const l of seed.labels) expect(seed.notes.filter((n) => n.labels?.includes(l)).length, l).toBeGreaterThan(1);
  });

  it('keeps each note within 60 words, with a link to a file that exists or to a live page', () => {
    for (const { title, text = '' } of seed.notes) {
      expect(wordsIn(`${title} ${text}`), title).toBeLessThanOrEqual(60);
      const link = text.split('\n').at(-1) as string;
      expect(link, title).toMatch(/^https:\/\/\S+$/);
      if (link.startsWith(config.repo)) expect(existsSync(link.slice(config.repo.length)), link).toBe(true);
    }
  });

  it('shows the projects with the pictures of the deck, each with a description', () => {
    const shown = seed.notes.flatMap((n) => (n.picture ? [n.picture] : []));
    expect(shown.map((p) => p.src)).toEqual(['/pictures/kekal.png', '/pictures/kawal.png', '/pictures/terkini.png']);
    for (const { src, width, height, alt } of shown) {
      const file = readFileSync(`public${src}`);
      expect(file.equals(readFileSync(`deck/img/proof-${src.split('/').at(-1)}`)), src).toBe(true);
      expect([width, height]).toEqual([file.readUInt32BE(16), file.readUInt32BE(20)]);
      expect(wordsIn(alt)).toBeGreaterThan(5);
    }
  });

  it('refuses words that are not in the dossier, words that are there twice, and a note that is too long', () => {
    const find = (from: string, to: string) => () => passage('One two. One three. End.', { title: 'x', from, to });
    expect(find('One three', 'End.')()).toBe('One three. End.');
    expect(find('Four', 'End.')).toThrow(/does not have/);
    expect(find('One', 'End.')).toThrow(/twice/);
    expect(find('End.', 'One')).toThrow(/after its start/);
    const with_ = (over: Partial<DossierConfig>) => () => buildDossier(source, { ...config, ...over });
    expect(with_({ maxWords: 20 })).toThrow(/more than 20/);
    expect(with_({ criteria: {} })).toThrow(/unknown criterion/);
  });
});

describe('addresses in the dossier', () => {
  it('are asked for by one word in the query', () => {
    expect(['?dossier', '?dossier=', '?note=a&dossier'].map(asksForDossier)).toEqual([true, true, true]);
    expect(['', '?q=dossier', '?note=dossier'].map(asksForDossier)).toEqual([false, false, false]);
  });

  it('keep that word first and once, with the rest of the address as it was', () => {
    expect(withWord('/', 'dossier')).toEqual({ pathname: '/', search: '?dossier' });
    expect(withWord('/label/Edge-Case%20Thinking', 'dossier')).toEqual({ pathname: '/label/Edge-Case%20Thinking', search: '?dossier' });
    expect(withWord('/search?q=undo&dossier=', 'dossier')).toEqual({ pathname: '/search', search: '?dossier&q=undo' });
    expect(withWord({ search: 'dossier=&note=note-1' }, 'dossier')).toEqual({ search: '?dossier&note=note-1' });
    expect(withWord({ search: '' }, 'dossier')).toEqual({ search: '?dossier' });
  });

  it('do the same for the two copies on /two-tabs, and only for those two', () => {
    expect(['?try=left', '?note=a&try=right', '?try', '?try=both', '?q=try'].map(sideIn)).toEqual(['left', 'right', null, null, null]);
    expect(withWord('/search?q=undo&try=right', 'try=left')).toEqual({ pathname: '/search', search: '?try=left&q=undo' });
  });

  it('are used by every link and navigation: nothing takes those from the router itself', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && f !== 'app/links.tsx');
    const direct = files.filter((f) =>
      [...readFileSync(`src/${f}`, 'utf8').matchAll(/import\s+([^;]*?)\s+from 'react-router'/g)].some(([, names = '']) =>
        /\*|\b(Link|NavLink|Navigate|useNavigate|useSubmit|Form)\b/.test(names),
      ),
    );
    expect(direct).toEqual([]);
  });
});
