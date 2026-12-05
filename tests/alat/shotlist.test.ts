import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DOC, loadConfig, loadDoc } from '../../alat/pariti/io.ts';
import type { ParityDoc, ParityItem } from '../../alat/pariti/schema.ts';
import { buildShots, formatMarkdown, formatTelegram } from '../../alat/shotlist/shotlist.ts';
import type { ShotlistConfig } from '../../alat/shotlist/shotlist.ts';

const parity = loadConfig();
const baseConfig = JSON.parse(
  readFileSync(new URL('../../alat/shotlist/config.json', import.meta.url), 'utf8'),
) as ShotlistConfig;
const config: ShotlistConfig = { ...baseConfig, prefix: 'pfx', maxShots: 40, telegramMaxChars: 3500 };

function item(id: string, over: Partial<ParityItem> = {}): ParityItem {
  return {
    id,
    kategori: id.charAt(0),
    berat: 1,
    keterangan: `item ${id}`,
    viewport: ['desktop'],
    status: 'todo',
    bukti: { e2e: [], kita: [], rujukan: [] },
    ...over,
  };
}
const doc = (items: ParityItem[]): ParityDoc => ({ versi: 1, sumber: 'test', item: items });

describe('buildShots', () => {
  it('makes one shot per viewport and state, with stable names', () => {
    const shots = buildShots(doc([item('V02', { viewport: ['desktop', 'mobile'], keadaan: ['closed', 'Open Drawer'] })]), parity, config);
    expect(shots.map((s) => s.file)).toEqual([
      'pfx-V02-desktop-closed.png',
      'pfx-V02-desktop-open-drawer.png',
      'pfx-V02-mobile-closed.png',
      'pfx-V02-mobile-open-drawer.png',
    ]);
    expect(shots[2]?.viewportLabel).toBe('390x844');
  });

  it('omits the default state from the name and uses recordings for motion items', () => {
    const shots = buildShots(doc([item('V01'), item('M01')]), parity, config);
    expect(shots.map((s) => s.file)).toEqual(['pfx-V01-desktop.png', 'pfx-M01-desktop.mp4']);
    expect(shots[1]?.recording).toBe(true);
  });

  it('skips categories that need no capture (code quality)', () => {
    expect(buildShots(doc([item('C01'), item('C05')]), parity, config)).toEqual([]);
  });

  it('gives every rehearsal shot a unique file name', () => {
    const { doc: rehearsal } = loadDoc(DEFAULT_DOC, parity);
    const shots = buildShots(rehearsal as ParityDoc, parity, config);
    expect(shots.length).toBeGreaterThan(40);
    expect(new Set(shots.map((s) => s.file)).size).toBe(shots.length);
    expect(shots.every((s) => s.viewport === 'desktop' || s.viewport === 'mobile')).toBe(true);
  });
});

describe('formatTelegram', () => {
  it('numbers lines, states the manual-only rule and keeps each message under the limit', () => {
    const items = Array.from({ length: 30 }, (_, i) => item(`V${String(i + 1).padStart(2, '0')}`, { keterangan: 'x'.repeat(120) }));
    const shots = buildShots(doc(items), parity, config);
    const messages = formatTelegram(shots, { ...config, telegramMaxChars: 1000, maxShots: 10 }, parity.defaultState);
    expect(messages.length).toBeGreaterThan(1);
    expect(messages.every((m) => m.length <= 1000)).toBe(true);
    expect(messages[0]).toMatch(/by hand only/);
    expect(messages[0]).toMatch(/Over the 10-file budget/);
    expect(messages.join('\n')).toMatch(/^30\. pfx-V30-desktop\.png/m);
  });

  it('has no budget warning when under the budget', () => {
    const messages = formatTelegram(buildShots(doc([item('V01')]), parity, config), config, parity.defaultState);
    expect(messages).toHaveLength(1);
    expect(messages[0]).not.toMatch(/budget/);
  });
});

describe('formatMarkdown', () => {
  it('writes a table row per shot and escapes pipes', () => {
    const shots = buildShots(doc([item('V01', { keterangan: 'a | b' }), item('M01')]), parity, config);
    const md = formatMarkdown(shots, 'src', config);
    expect(md).toContain('| `pfx-V01-desktop.png` | V01 | a \\| b | 1440x900 | default | screenshot |');
    expect(md).toContain('| `pfx-M01-desktop.mp4` | M01 |');
    expect(md).toMatch(/2 files\./);
  });
});
