import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { devices } from '@playwright/test';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../alat/pariti/io.ts';
import type { ParityDoc, ParityItem } from '../../alat/pariti/schema.ts';
import { assertAllowed, planShots, shotUrl } from '../../alat/tangkap/plan.ts';
import type { CaptureConfig } from '../../alat/tangkap/plan.ts';
import { siteBase, target } from '../../alat/tangkap/pictures.ts';
import type { Picture, PictureConfig } from '../../alat/tangkap/pictures.ts';

const parity = loadConfig();
const shipped = JSON.parse(readFileSync('alat/tangkap/config.json', 'utf8')) as CaptureConfig;
// Frozen test config so the tests do not depend on what the shipped allowlist holds.
const config: CaptureConfig = { ...shipped, allowedHosts: ['localhost', '127.0.0.1', 'clone.test'], items: {} };

const item = (id: string, over: Partial<ParityItem> = {}): ParityItem => ({
  id, kategori: id.charAt(0), berat: 1, keterangan: id, viewport: ['desktop'], status: 'todo',
  bukti: { e2e: [], kita: [], rujukan: [] }, ...over,
});
const doc = (items: ParityItem[]): ParityDoc => ({ versi: 1, sumber: 'test', item: items });

describe('host allowlist (clean room)', () => {
  it('refuses a host that is not ours', () => {
    expect(() => assertAllowed('https://example.com', config)).toThrow(/example\.com refused/);
    expect(() => assertAllowed('https://clone.test.example.com/', config)).toThrow(/refused/);
  });

  it('accepts our own hosts and refuses other protocols', () => {
    expect(assertAllowed('http://127.0.0.1:4173/', config).hostname).toBe('127.0.0.1');
    expect(assertAllowed('https://clone.test/x', config).pathname).toBe('/x');
    expect(() => assertAllowed('file:///etc/passwd', config)).toThrow(/protocol/);
    expect(() => assertAllowed('not a url', config)).toThrow(/not a URL/);
  });

  it('refuses a configured path that points at another host', () => {
    expect(shotUrl('http://localhost:4173', '/trash', config)).toBe('http://localhost:4173/trash');
    expect(() => shotUrl('http://localhost:4173', 'https://example.com/', config)).toThrow(/refused/);
    expect(() => shotUrl('http://localhost:4173', '//example.com/x', config)).toThrow(/refused/);
  });

  it('the shipped allowlist holds only local hosts and the clone domain', () => {
    for (const host of shipped.allowedHosts) expect(host).toMatch(/^(localhost|127\.0\.0\.1|kembar2?\.sasateguh\.com)$/);
    expect(shipped.proofHosts).toEqual(['kekal.sasateguh.com', 'kawal.sasateguh.com', 'aimanmalib.github.io', 'rangka.sasateguh.com']);
  });

  it('cli exits 2 for a foreign base URL before opening a browser', () => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    const res = spawnSync(process.execPath, ['alat/tangkap/cli.ts', 'https://example.com'], { encoding: 'utf8', env });
    expect(res.status).toBe(2);
    expect(res.stderr).toMatch(/refused/);
    // A cold Node start that imports Playwright can pass 5 s while other suites build in parallel.
  }, 30_000);
});

describe('planShots', () => {
  it('makes one shot per viewport and state, with default path /', () => {
    const shots = planShots(doc([item('V01', { viewport: ['desktop', 'mobile'] })]), parity, config, 'http://localhost:4173');
    expect(shots.map((s) => s.file)).toEqual(['V01-desktop-default.png', 'V01-mobile-default.png']);
    expect(shots.every((s) => s.url === 'http://localhost:4173/' && !s.skip)).toBe(true);
  });

  it('skips non-default states that have no steps and runs configured ones', () => {
    const withSteps: CaptureConfig = { ...config, items: { V02: { path: '/archive', states: { open: [{ klik: '[aria-label="Main menu"]' }] } } } };
    const shots = planShots(doc([item('V02', { keadaan: ['closed', 'open'] })]), parity, withSteps, 'http://localhost:4173');
    const byState = Object.fromEntries(shots.map((s) => [s.state, s]));
    expect(byState.closed?.skip).toMatch(/no steps/);
    expect(byState.open?.skip).toBeUndefined();
    expect(byState.open?.steps).toHaveLength(1);
    expect(byState.open?.url).toBe('http://localhost:4173/archive');
  });

  it('refuses to plan against a foreign base', () => {
    expect(() => planShots(doc([item('V01')]), parity, config, 'https://example.com')).toThrow(/refused/);
  });
});

describe('pictures from the deployed site', () => {
  const list = JSON.parse(readFileSync('alat/tangkap/pictures.json', 'utf8')) as PictureConfig;

  it('uses the one deployed host of the allowlist', () => {
    expect(siteBase(config)).toBe('https://clone.test');
    expect(() => siteBase({ ...config, allowedHosts: ['localhost'] })).toThrow(/one deployed site/);
    expect(() => siteBase({ ...config, allowedHosts: ['a.test', 'b.test'] })).toThrow(/one deployed site/);
  });

  it('opens another site only for a proof picture, and only one of our own', () => {
    const shot: Picture = { file: 'a.png', engine: 'chromium' };
    const proof: Picture = { ...shot, url: 'https://kekal.sasateguh.com', ready: 'Try' };
    expect(target(shot, 'https://clone.test/', config)).toEqual({ url: 'https://clone.test/', allowed: config });
    expect(target(proof, 'https://clone.test/', config).allowed.allowedHosts).toEqual(shipped.proofHosts);
    expect(() => target({ ...proof, url: 'https://example.com/' }, 'https://clone.test/', config)).toThrow(/example\.com refused/);
    expect(() => target({ ...shot, url: 'https://kekal.sasateguh.com' }, 'https://clone.test/', config)).toThrow(/ready text/);
    expect(() => assertAllowed('https://kekal.sasateguh.com', shipped)).toThrow(/refused/);
  });

  it.each(list.pictures.filter((p) => p.file.endsWith('.png')))('$file has the size its entry plans', (p) => {
    const bytes = readFileSync(p.file);
    const scale = p.scale ?? devices[p.device!]!.deviceScaleFactor;
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([p.viewport!.width * scale, p.viewport!.height * scale]);
    if (p.maxBytes) expect(bytes.length).toBeLessThanOrEqual(p.maxBytes);
  });
});
