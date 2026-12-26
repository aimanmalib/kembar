// Deploy contract (headers, image, label), read from the committed files.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHeaders, readHeaders } from '../../alat/headers/headers.ts';
import label from '../../src/data/label.json' with { type: 'json' };

const read = (p: string) => readFileSync(p, 'utf8');

describe('deploy/headers.conf', () => {
  const h = readHeaders('deploy/headers.conf');

  it('sends a self-only CSP and noindex', () => {
    expect(h['Content-Security-Policy']).toMatch(/^default-src 'self'(;|$)/);
    expect(h['Content-Security-Policy']).not.toMatch(/https?:/);
    expect(h['X-Robots-Tag']).toBe('noindex');
  });

  it('parses only add_header lines', () => {
    expect(parseHeaders('# x\nadd_header A "1" always;\n  add_header B-C "two words";\nfoo bar;')).toEqual({ A: '1', 'B-C': 'two words' });
  });
});

describe('deploy/nginx.conf', () => {
  const conf = read('deploy/nginx.conf');
  const blocks = conf.split(/\n\s*location\s+/).slice(1);

  it('includes the shared headers in every location (add_header inside a location drops inherited ones)', () => {
    expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) expect(b.split('}')[0]).toContain('include /etc/nginx/snippets/headers.conf;');
  });

  it('falls back to index.html for SPA routes and never caches HTML', () => {
    expect(conf).toContain('try_files $uri /index.html;');
    const html = blocks.filter((b) => b.startsWith('= /index.html') || b.startsWith('/ {'));
    expect(html).toHaveLength(2);
    for (const b of html) expect(b).toContain('add_header Cache-Control "no-cache" always;');
  });
});

describe('image contents', () => {
  it('ships only dist/ in the nginx stage', () => {
    const final = read('deploy/Dockerfile').split(/^FROM /m).at(-1) ?? '';
    const copies = final.split('\n').filter((l) => l.startsWith('COPY '));
    expect(copies.some((l) => l.includes('--from=build /app/dist/'))).toBe(true);
    for (const l of copies) expect(l).toMatch(/--from=build \/app\/dist\/|^COPY deploy\/(nginx|headers)\.conf /);
  });

  it('checks health every two minutes, but every few seconds while starting (ADR 0030)', () => {
    const final = read('deploy/Dockerfile').split(/^FROM /m).at(-1) ?? '';
    const checks = final.split('\n').filter((l) => l.startsWith('HEALTHCHECK '));
    expect(checks).toHaveLength(1);
    const [options = '', cmd] = (checks[0] ?? '').split(' CMD ');
    const option = (name: string) => Number(new RegExp(` --${name}=(\\d+)s?(?= |$)`).exec(options)?.[1]);
    expect(option('interval')).toBe(120);
    expect(option('retries')).toBeGreaterThanOrEqual(1);
    expect(option('retries')).toBeLessThanOrEqual(3);
    expect(option('start-period')).toBeGreaterThanOrEqual(30);
    expect(option('start-interval')).toBeGreaterThan(0);
    expect(option('start-interval')).toBeLessThanOrEqual(3);
    expect(cmd).toBe('wget -q -O /dev/null http://127.0.0.1/ || exit 1');
  });

  it('keeps internal notes, git and node_modules out of the build context', () => {
    const ignore = read('.dockerignore').split('\n');
    for (const p of ['dalaman/', 'node_modules/', '.git/', 'laporan/']) expect(ignore).toContain(p);
  });
});

describe('index.html link preview', () => {
  const html = read('index.html');
  const meta = (attr: string, key: string) =>
    new RegExp(`<meta ${attr}="${key}" content="([^"]+)"`).exec(html)?.[1];

  it('has absolute og:image under 300 KB, og:title, description and twitter card', () => {
    const img = meta('property', 'og:image') ?? '';
    expect(img).toMatch(/^https:\/\/[^/]+\/og\.png$/);
    expect(statSync('public/og.png').size).toBeLessThanOrEqual(300 * 1024);
    expect(meta('property', 'og:title')).toBeTruthy();
    expect(meta('name', 'description')).toBeTruthy();
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'robots')).toBe('noindex');
  });

  it('uses the logo of the header as the tab icon', () => {
    expect(html).toContain('href="/favicon.svg"');
    expect(read('public/favicon.svg')).toBe(read('brand/logo.svg'));
  });

  it('ends the static title with the event label suffix', () => {
    expect(/<title>([^<]+)<\/title>/.exec(html)?.[1]).toMatch(new RegExp(` · ${label.titleSuffix}$`));
  });
});
