// The third browser (ADR 0072): what it runs exists, every place that runs the
// suite has the browser, and only its own remark is let through.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isBrowserNotice } from '../../alat/gerbang/console.ts';
import { gate } from '../../alat/gerbang/settings.ts';
import config from '../../playwright.config.ts';

const { smoke, projects } = gate.report;
const engine = smoke.project.split('-')[0]!;
const notice = (file: string) =>
  `[JavaScript Warning: "Layout was forced before the page was fully loaded. If stylesheets are not yet loaded this may cause a flash of unstyled content." {file: "${file}" line: 400}]`;

describe('the smoke set', () => {
  it('is a list of spec files that exist, run by one project beside those that run everything', () => {
    expect(smoke.specs.length).toBeGreaterThan(5);
    expect(smoke.specs.filter((file) => !existsSync(file))).toEqual([]);
    expect(config.projects?.map((p) => p.name)).toEqual([...projects, smoke.project]);
    const limited = config.projects?.filter((p) => p.testMatch !== undefined);
    expect(limited?.map((p) => [p.name, p.testMatch])).toEqual([[smoke.project, smoke.specs.map((file) => `**/${file}`)]]);
  });

  it('has its browser in the gate and in CI', () => {
    expect(readFileSync('scripts/gerbang-ujian.sh', 'utf8')).toMatch(new RegExp(`playwright install --with-deps .*\\b${engine}\\b`));
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
    expect(ci).toContain(`playwright install --with-deps ${engine}`);
    expect(ci).toContain(`playwright test --project=${smoke.project}`);
  });
});

describe('a browser notice', () => {
  it('is let through in that browser only, and only word for word', () => {
    expect(isBrowserNotice(engine, notice('debugger eval code'))).toBe(true);
    expect(isBrowserNotice(engine, notice('http://127.0.0.1:4173/?dossier'))).toBe(true);
    for (const other of ['chromium', 'webkit', undefined]) expect(isBrowserNotice(other, notice('x'))).toBe(false);
    for (const text of ['Layout was forced', `${notice('x')} and more`, '[JavaScript Warning: "Cookie “a” has been rejected." {file: "x" line: 1}]', 'CSP violation: style-src-elem refused inline'])
      expect(isBrowserNotice(engine, text), text).toBe(false);
  });
});
