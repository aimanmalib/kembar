import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteUrl } from '../../alat/hidup/address.ts';
import settings from '../../alat/hidup/config.json' with { type: 'json' };

describe('alat/hidup', () => {
  it('opens only our own hosts', () => {
    expect(siteUrl(undefined, settings)).toBe(settings.defaultUrl);
    expect(siteUrl('http://127.0.0.1:4173/x', settings)).toBe('http://127.0.0.1:4173');
    expect(() => siteUrl('https://keep.google.com', settings)).toThrow('not one of our hosts');
    expect(() => siteUrl('https://kembar.sasateguh.com.example.org', settings)).toThrow('not one of our hosts');
  });

  it('checks the host that deploy/deploy.sh publishes', () => {
    const host = /^SITE_HOST=(.+)$/m.exec(readFileSync('deploy/site.env', 'utf8'))?.[1];
    expect(new URL(settings.defaultUrl).hostname).toBe(host);
  });

  it('names spec files that exist, and leaves out a group that exists', () => {
    for (const file of settings.specs) expect(existsSync(file), file).toBe(true);
    const text = settings.specs.map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(text).toContain(`test.describe('${settings.leaveOut}'`);
  });
});
