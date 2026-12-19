import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import icons from '../../src/data/icons.json' with { type: 'json' };
import config from '../../alat/ikon/config.json' with { type: 'json' };
import { buildSet, pathOf } from '../../alat/ikon/ikon.ts';

describe('icon subset (K7)', () => {
  it('holds exactly the configured Material Symbols, each one path', () => {
    expect(Object.keys(icons.paths).sort()).toEqual([...config.names].sort());
    for (const d of Object.values(icons.paths)) expect(d).toMatch(/^[Mm][-\d.]/);
    expect(icons.source).toMatch(/^@material-symbols\/svg-400@[\d.]+ outlined \(Apache-2\.0\)$/);
  });

  it('pathOf rejects files with no path or several paths', () => {
    expect(pathOf('<svg><path d="M1 1Z"/></svg>', 'x')).toBe('M1 1Z');
    expect(() => pathOf('<svg></svg>', 'x')).toThrow(/found 0/);
    expect(() => pathOf('<svg><path d="M1Z"/><path d="M2Z"/></svg>', 'x')).toThrow(/found 2/);
  });

  // Provenance: the committed paths equal the installed official package.
  const dir = join('node_modules', config.package);
  it.runIf(existsSync(dir))('matches the installed package byte for byte', () => {
    const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string };
    expect(buildSet(config, dir, version)).toEqual(icons);
  });
});
