// src/data/parts.json against the code: every part exists, marks its own
// element, is drawn where the list says and reads the state the list says.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readParts, withPartsTable } from '../../alat/dek/parts.ts';
import { readStates } from '../../alat/dek/structure.ts';

const list = readParts();
const names = list.parts.map((p) => p.name);
const source = new Map(list.parts.map((p) => [p.name, existsSync(p.file) ? readFileSync(p.file, 'utf8') : '']));
const marks = (code: string) => [...code.matchAll(/\s(?:data-part|part)="(\w+)"/g)].map((m) => m[1]);

describe('parts.json', () => {
  it('names each part once', () => {
    expect(names.length).toBeGreaterThan(8);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(list.parts)('$name is in its file, marked, and described as the code has it', (part) => {
    expect(existsSync(part.file), part.file).toBe(true);
    const code = source.get(part.name) as string;
    expect(code).toMatch(new RegExp(`export (default )?function ${part.name}\\b`));
    expect(marks(code)).toContain(part.name);
    expect(part.state).toEqual(readStates(code));
    for (const state of part.state) expect(list.states).toHaveProperty(state);
    const drawnBy = names.filter((n) => n !== part.name && new RegExp(`<${part.name}\\b`).test(source.get(n) as string));
    expect([...part.in].sort()).toEqual(drawnBy.sort());
    if (part.name !== 'App') expect(part.in).not.toEqual([]);
  });

  it('knows every mark in the code', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));
    const found = files.flatMap((f) => marks(readFileSync(`src/${f}`, 'utf8')));
    expect([...new Set(found)].sort()).toEqual([...names].sort());
  });

  it('is the table in NOTES.md (npm run rajah after a change)', () => {
    const notes = readFileSync('NOTES.md', 'utf8');
    expect(withPartsTable(notes, list) === notes, 'NOTES.md is out of date').toBe(true);
    expect(() => withPartsTable('no markers', list)).toThrow('table of parts');
  });
});
