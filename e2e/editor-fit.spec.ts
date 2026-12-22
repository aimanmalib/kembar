// The editor opens as tall as its text: the field used to be measured while the
// dialog was still hidden, so a longer note opened cut to two lines.
import type { Locator } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, ready, still } from './support/app.ts';

const lines = Array.from({ length: 9 }, (_, i) => `Line ${i + 1} of the list, long enough to wrap in a narrow window`).join('\n');
const hidden = (field: Locator) => field.evaluate((e) => e.scrollHeight - e.clientHeight);

test('a long note opens with all its text showing, also after the window gets narrower', async ({ page }, info) => {
  await ready(page);
  await (await addNote(page, 'House move', lines)).getByRole('heading').click();
  const field = page.getByTestId('note-editor').getByRole('textbox', { name: ui.composer.placeholder });
  await still(page);
  expect(await hidden(field)).toBeLessThanOrEqual(0);
  if (info.project.use.isMobile) return;
  await page.setViewportSize({ width: 700, height: 900 });
  await expect.poll(() => hidden(field)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 420, height: 900 });
  await expect.poll(() => hidden(field)).toBeLessThanOrEqual(0);
});
