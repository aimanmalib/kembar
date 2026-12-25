// ADR 0042: the version of the service worker follows what was built, and no
// cache between the site and the browser may keep an old /sw.js.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { planProject } from '../../alat/benih/benih.ts';
import { loadBenihConfig, SAMPLE } from '../../alat/benih/cli.ts';
import { buildFacts } from '../../alat/offline/plugin.ts';

const BUILT = { 'index.html': '<p>1</p>', 'assets/a-1.js': 'a', 'assets/b-2.css': 'b', 'sw.js': 'worker' };

describe('buildFacts', () => {
  it('lists the hashed files only, as addresses', () => {
    expect(buildFacts(BUILT).files).toEqual(['/assets/a-1.js', '/assets/b-2.css']);
  });

  it('gives the same version for the same build, in any order', () => {
    expect(buildFacts(Object.fromEntries(Object.entries(BUILT).reverse()))).toEqual(buildFacts(BUILT));
  });

  it('gives another version when a file, the page or the worker changes', () => {
    const versions = Object.keys(BUILT).map((name) => buildFacts({ ...BUILT, [name]: 'changed' }).version);
    expect(new Set([buildFacts(BUILT).version, ...versions]).size).toBe(versions.length + 1);
  });
});

const NGINX = 'deploy/nginx.conf';
const starter = planProject(resolve('.'), 'alat/benih/templat', SAMPLE, loadBenihConfig());

describe.each([
  ['this site', readFileSync(NGINX, 'utf8')],
  ['the finale starter', starter.get(NGINX)?.content ?? ''],
])('nginx.conf of %s', (_, conf) => {
  it('sends sw.js as no-store, and 404 rather than the page when a build has none', () => {
    const block = conf.split('location = /sw.js {')[1]?.split('}')[0] ?? '';
    expect(block).toContain('add_header Cache-Control "no-store" always;');
    expect(block).toContain('try_files $uri =404;');
    expect(block).toContain('include /etc/nginx/snippets/headers.conf;');
  });
});
