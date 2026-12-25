// What only a deployed site can show: the headers its server and proxy really
// send, and that the shortcut list is the one the README describes.
import { readFileSync } from 'node:fs';
import { expect, test } from '../gerbang/fixture.ts';
import { ready } from '../../e2e/support/app.ts';

test('the service worker is JavaScript and is never kept by a cache', async ({ request }) => {
  const res = await request.get('/sw.js');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('javascript');
  expect(res.headers()['cache-control']).toContain('no-store');
});

test('the help lists as many shortcuts as the README says, with undo from the grid', async ({ page }) => {
  const said = Number(/for the (\d+) shortcuts/.exec(readFileSync('README.md', 'utf8'))?.[1]);
  expect(said).toBeGreaterThan(0);
  await ready(page);
  await page.keyboard.press('?');
  const rows = page.getByTestId('shortcut-row');
  await expect(rows).toHaveCount(said);
  await expect(rows.filter({ hasText: 'Undo last change' })).toHaveCount(1);
});
