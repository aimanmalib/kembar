// Pictures on notes (H11): a new note from "New note with image", more pictures
// in the editor, removal with undo, refusal of other files, and the header's
// Refresh. Runs on desktop and phone.
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import rules from '../src/data/images.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, putRawNote, rawNote, ready, reloadSaved, shot, still } from './support/app.ts';
import { pngFile } from './support/png.ts';

async function choose(page: Page, button: Locator, files: Parameters<Locator['setInputFiles']>[0]) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(files as never);
}

/** The picture has really been decoded, not just placed (a CSP block or lost bytes would leave 0). */
const drawn = (img: Locator) => expect.poll(() => img.evaluate((e: HTMLImageElement) => (e.complete ? e.naturalWidth : 0)));

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('a new note with an image is saved, survives a reload and shows under the Images filter', async ({ page }, info) => {
  test.slow(); // two axe passes, a redraw and a reload on a shared host
  await ready(page);
  await choose(page, page.getByTestId('composer-new-image'), pngFile('hills.png', 2000, 1000));
  const composer = page.getByTestId('composer');
  await expect(composer).toHaveAttribute('data-open', 'true');
  await drawn(composer.locator('img')).toBe(rules.maxEdgePx); // larger than the limit, so redrawn
  await composer.getByRole('textbox', { name: ui.composer.title }).fill('Hills');
  await still(page);
  await checkA11y(page, info, 'composer with an image');
  await shot(page, info, 'images-composer');
  await composer.getByTestId('composer-close').click();

  await reloadSaved(page);
  const saved = card(page, 'Hills');
  const picture = saved.locator('img');
  await drawn(picture).toBe(rules.maxEdgePx);
  const [c, p] = [(await saved.boundingBox())!, (await picture.boundingBox())!];
  expect(Math.abs(p.width - (c.width - 2))).toBeLessThanOrEqual(1); // edge to edge inside the border
  expect(p.width / p.height).toBeCloseTo(2, 1);
  await noOverflow(page);
  await checkA11y(page, info, 'card with an image');
  await shot(page, info, 'images-card');

  if (!info.project.use.isMobile) {
    // The pin sits over the picture: a real click must reach it.
    await saved.hover();
    await saved.getByTestId('pin').click();
    await expect(page.getByTestId('pinned-grid').getByTestId('note-card').filter({ hasText: 'Hills' })).toHaveCount(1);
  }

  await page.goto('/search');
  await page.getByTestId('facet-type').filter({ hasText: ui.search.type.images }).click();
  await expect(page.getByTestId('note-card')).toHaveCount(1);
  await expect(card(page, 'Hills')).toHaveCount(1);
});

test('the editor adds several images, removes one and undoes the removal', async ({ page }, info) => {
  test.slow(); // three pictures and an axe pass on a shared host
  await ready(page);
  await (await addNote(page, 'Album', 'three views')).click();
  const editor = page.getByTestId('note-editor');
  await choose(page, editor.getByTestId('editor-add-image'), [
    pngFile('a.png', 300, 200),
    pngFile('b.png', 200, 300, [230, 170, 120]),
    pngFile('c.png', 300, 300, [190, 150, 210]),
  ]);
  await expect(editor.locator('img')).toHaveCount(3);
  await still(page);
  await checkA11y(page, info, 'editor with images');
  await noOverflow(page);
  await shot(page, info, 'images-editor');
  const second = ui.images.alt.replace('{i}', '2').replace('{n}', '3');
  await editor.getByRole('button', { name: ui.images.remove.replace('{name}', second) }).click();
  await expect(editor.locator('img')).toHaveCount(2);
  await editor.getByTestId('editor-undo').click();
  await expect(editor.locator('img')).toHaveCount(3);
  await page.getByTestId('editor-close').click();
  await expect(editor).toHaveCount(0);
  await expect(card(page, 'Album').locator('img')).toHaveCount(3);
  await page.setViewportSize({ width: 320, height: 640 });
  await still(page);
  await noOverflow(page);
});

test('closing at once keeps a picture that is still being read', async ({ page }) => {
  // Hold every decode until the composer has closed.
  await page.addInitScript(() => {
    const decode = window.createImageBitmap.bind(window) as (file: Blob, options?: ImageBitmapOptions) => Promise<ImageBitmap>;
    const gate = new Promise<void>((open) => ((window as unknown as { openGate: () => void }).openGate = open));
    window.createImageBitmap = (async (file: Blob, options?: ImageBitmapOptions) => {
      await gate;
      return decode(file, options);
    }) as typeof window.createImageBitmap;
  });
  await ready(page);
  await page.getByTestId('composer-open').click();
  const composer = page.getByTestId('composer');
  await composer.getByRole('textbox', { name: ui.composer.title }).fill('Quick');
  await choose(page, composer.getByTestId('composer-add-image'), pngFile('q.png', 60, 40));
  await composer.getByTestId('composer-close').click();
  await expect(composer).toHaveAttribute('data-open', 'false');
  await page.evaluate(() => (window as unknown as { openGate: () => void }).openGate());
  await drawn(card(page, 'Quick').locator('img')).toBe(60);
});

test('cancelling the file chooser leaves the note open', async ({ page, browserName }) => {
  await ready(page);
  await (await addNote(page, 'Album', 'no picture yet')).click();
  const editor = page.getByTestId('note-editor');
  await still(page);
  await page.evaluate(() => {
    const seen = window as unknown as { cancels: number };
    seen.cancels = 0;
    document.addEventListener('cancel', () => (seen.cancels += 1), true);
  });
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Page.enable');
    await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true });
    await editor.getByTestId('editor-add-image').click();
  } else {
    // Only Chromium lets a test cancel the chooser; this is the event the browser would send.
    await editor.getByTestId('image-input').dispatchEvent('cancel', { bubbles: true });
  }
  await expect.poll(() => page.evaluate(() => (window as unknown as { cancels: number }).cancels)).toBe(1);
  await still(page);
  await editor.getByRole('textbox', { name: ui.composer.title }).fill('Album, later');
  await page.keyboard.press('Escape'); // the dialog's own cancel still closes it
  await expect(editor).toHaveCount(0);
  await expect(card(page, 'Album, later')).toHaveCount(1);
});

test('a file that is not a picture is refused with a reason and no note is made', async ({ page }) => {
  await ready(page);
  const before = await noteCount(page);
  const fake = { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') };
  await choose(page, page.getByTestId('composer-new-image'), fake);
  await expect(page.getByTestId('toast')).toContainText('could not be added');
  await expect(page.getByTestId('composer')).toHaveAttribute('data-open', 'false');
  expect(await noteCount(page)).toBe(before);
});

test('Refresh reads the notes from storage again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the phone header has no Refresh button');
  await ready(page);
  await putRawNote(page, rawNote('Written elsewhere')); // no broadcast, so this tab cannot know
  await expect(card(page, 'Written elsewhere')).toHaveCount(0);
  await page.getByTestId('refresh').click();
  await expect(card(page, 'Written elsewhere')).toHaveCount(1);
});
