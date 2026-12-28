// The repository is read by people who do not have our private planning notes, so
// no file may point at a rule or a step number in them. Say the reason instead.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const folders = ['.depot', '.github', 'alat', 'brand', 'deck', 'deploy', 'docs', 'e2e', 'scripts', 'src', 'tests', 'video'];
const rootFiles = ['.dockerignore', '.gitignore', 'AI_USAGE.md', 'NOTES.md', 'README.md', 'index.html', 'package.json'];
const textFile = /(\.(cjs|conf|css|env|html|js|json|md|mjs|py|sh|srt|svg|ts|tsx|txt|vtt|yaml|yml)|Dockerfile|ignore)$/;
// Spelled in pieces, or this file would find itself.
const code = new RegExp(`(^|[^A-Za-z0-9])(${'P'}RD|P[0-9][a-g][0-9]?|K[0-9]{1,2}|J[A-D][0-9]{1,2}[a-z]?|PL-[0-9]+)([^A-Za-z0-9]|$)`);
/** Embedded fonts and images are random letters, not words. */
const withoutData = (text: string) => text.replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/g, '');

const files = [
  ...rootFiles,
  ...folders.flatMap((dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && textFile.test(e.name))
      .map((e) => join(e.parentPath, e.name)),
  ),
];

describe('public text', () => {
  it('never points at the private planning notes', () => {
    expect(files.length).toBeGreaterThan(300);
    const found = files.flatMap((file) =>
      withoutData(readFileSync(file, 'utf8'))
        .split('\n')
        .flatMap((line, i) => (code.test(line) ? [`${file}:${i + 1}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it('explains the Malay folder names where a reader meets them', () => {
    for (const file of ['README.md', 'NOTES.md']) expect(readFileSync(file, 'utf8')).toContain('`alat` is tools');
  });
});
