import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SebelahReport } from '../../alat/sebelah/ukur.ts';

const folder = 'alat/latihan-visual/bina';
const html = readFileSync(`${folder}/index.html`, 'utf8');
const css = readFileSync(`${folder}/gaya.css`, 'utf8');
const source = readFileSync('alat/latihan-visual/acuan/SOURCE.md', 'utf8');
const config = JSON.parse(readFileSync('alat/latihan-visual/config.json', 'utf8'));
const text = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '\n').replace(/\s+/g, ' ');

describe('the page rebuilt from pictures', () => {
  it('is drawn by its own code: no picture, no script, nothing from the network', () => {
    expect(readdirSync(folder).sort()).toEqual(['HALAMAN.md', 'LICENSE-lucide.txt', 'gaya.css', 'index.html']);
    expect(html).not.toMatch(/<(script|img|image|picture|video|iframe|object|embed|style)\b|\sstyle=/i);
    expect(html + css).not.toMatch(/https?:|\/\/\w|url\(|@import|@font-face|base64/i);
    expect([...html.matchAll(/<link [^>]*href="([^"]+)"/g)].map((m) => m[1])).toEqual(['data:,', 'gaya.css']);
  });

  it('holds the five notes of the reference', () => {
    const notes = [...source.matchAll(/^\d\. (.+)$/gm)].map((m) => m[1]!);
    expect(notes).toHaveLength(5);
    for (const note of notes) {
      const parts = note.replace(/ \(.*\)$/, '').split(/: |, (?=[A-Z])| (?=#)/);
      for (const part of parts) expect(text, note).toContain(part);
    }
  });

  it('has every icon it asks for', () => {
    const drawn = new Set([...html.matchAll(/<symbol id="([\w-]+)"/g)].map((m) => m[1]));
    const used = new Set([...html.matchAll(/<use href="#([\w-]+)"/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(10);
    expect([...used].filter((id) => !drawn.has(id))).toEqual([]);
    expect([...drawn].filter((id) => !used.has(id))).toEqual([]);
  });

  it('says that its icon shapes are Lucide, and carries both notices', () => {
    const notice = readFileSync(`${folder}/LICENSE-lucide.txt`, 'utf8');
    expect(notice).toMatch(/^ISC License/);
    expect(notice).toContain('Lucide Contributors');
    expect(notice).toMatch(/The MIT License \(MIT\) \(for portions derived from Feather\)\s+Copyright \(c\) 2013-2023 Cole Bemis/);

    const icons = readFileSync(`${folder}/HALAMAN.md`, 'utf8').split(/^## /m).find((part) => part.startsWith('Icons\n'));
    expect(icons).toContain('](LICENSE-lucide.txt)');
    const ids = [...html.matchAll(/<symbol id="([\w-]+)"/g)].map((m) => m[1]!);
    expect(ids.filter((id) => !icons!.includes(`\`${id}\``))).toEqual([]);
    expect(icons).toContain(`The ${ids.length - 1} line icons`);
  });

  it('is never described as made from pictures alone', () => {
    const docs = readdirSync('docs', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`);
    const about = ['README.md', 'AI_USAGE.md', 'NOTES.md', `${folder}/HALAMAN.md`, ...docs]
      .map((file) => ({ file, words: readFileSync(file, 'utf8').replace(/\s+/g, ' ') }))
      .filter(({ file, words }) => file.startsWith(folder) || words.includes('latihan-visual/'));
    expect(about.map((d) => d.file)).toEqual(expect.arrayContaining(['README.md', 'docs/decisions/0050-visual-drill-reference.md']));
    for (const { file, words } of about) {
      expect(words, file).toContain('Lucide');
      expect(words, file).not.toMatch(/pictures alone|drawn by hand/i);
    }
  });

  it('moves with CSS only, and not at all under reduced motion', () => {
    expect(html).toContain('popovertarget="panel"');
    expect(css).toMatch(/#panel:popover-open \{ animation: slide var\(--slide\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*#panel:popover-open, #panel:popover-open::backdrop \{ animation: none; \}/);
  });

  it('gives every button without words a name', () => {
    const buttons = [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)];
    expect(buttons.length).toBeGreaterThan(10);
    const nameless = buttons.filter(([, attributes, inside]) => !/aria-label="[^"]+"/.test(attributes!) && !/>[^<]*\w[^<]*</.test(`>${inside}<`));
    expect(nameless.map((b) => b[0])).toEqual([]);
  });
});

describe('the numbers of the drill', () => {
  const path = 'laporan/sebelah.json';

  it('are in git, for both sizes and the movement, with nothing left out', () => {
    expect(existsSync(path)).toBe(true);
    const report = JSON.parse(readFileSync(path, 'utf8')) as SebelahReport;
    const { stills, motion } = config;
    expect(report.shots.map((s) => s.reference).sort()).toEqual(stills.map((s: { file: string }) => s.file).sort());
    for (const { file, width, height } of stills) {
      expect(report.shots.find((s) => s.reference === file)).toMatchObject({ ours: file, width, height });
    }
    expect(report.motion.map((m) => m.name)).toEqual([motion.folder]);
    expect(report.motion[0]!.ours.cutOff).toBe(false);
    expect(report.withoutPartner).toEqual({ ours: [], reference: [] });
    expect(source).toContain(`The movement lasts ${report.motion[0]!.reference.milliseconds} ms.`);
  });

  it('were measured with the limits set before the drill', () => {
    const report = JSON.parse(readFileSync(path, 'utf8')) as SebelahReport;
    expect(report.limits).toEqual(JSON.parse(readFileSync('alat/sebelah/config.json', 'utf8')).measure);
  });
});
