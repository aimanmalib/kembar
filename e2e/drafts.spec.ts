// W01/W03/W14: what is typed is stored before the composer or the editor is
// closed, survives a reload, and two tabs editing one note do not fight.
import type { Page } from '@playwright/test';
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import rules from '../src/data/rules.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, ready, saved, settled } from './support/app.ts';

type Stored = { title: string; body: { text?: string } };

/** Notes and log length as they are in IndexedDB now, not on screen. */
const db = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ notes: Stored[]; ops: number }>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['notes', 'ops']);
          const notes = tx.objectStore('notes').getAll();
          const ops = tx.objectStore('ops').count();
          tx.oncomplete = () => {
            open.result.close();
            resolve({ notes: notes.result as Stored[], ops: ops.result });
          };
        };
      }),
  );
const storedTitles = async (page: Page) => (await db(page)).notes.map((n) => n.title);

/** The timed save never fires, so only the save on hiding the page can store a draft. */
const withoutTimedSave = (page: Page) =>
  page.addInitScript((ms) => {
    const real = window.setTimeout;
    window.setTimeout = ((fn: TimerHandler, delay?: number, ...rest: unknown[]) => (delay === ms ? 0 : real(fn, delay, ...rest))) as typeof setTimeout;
  }, rules.draftSaveMs);

async function openEditor(page: Page, title: string) {
  await card(page, title).click();
  const editor = page.getByTestId('note-editor');
  await expect(editor).toBeVisible();
  return editor;
}

test('W01: a note typed in the open composer survives a reload and has no card before that', async ({ page }) => {
  await ready(page);
  const before = await noteCount(page);
  await page.getByTestId('composer-open').click();
  await page.getByTestId('composer').getByRole('textbox', { name: ui.composer.title }).fill('Never closed');
  await expect.poll(() => storedTitles(page)).toContain('Never closed');
  await expect(card(page, 'Never closed')).toHaveCount(0);
  await page.reload();
  await settled(page);
  await expect(card(page, 'Never closed')).toHaveCount(1);
  expect(await noteCount(page)).toBe(before + 1);
});

test('W03: an edit in the open editor survives a reload', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Half edited', 'first');
  const editor = await openEditor(page, 'Half edited');
  await editor.locator('textarea').fill('first and second');
  await expect.poll(async () => (await db(page)).notes.find((n) => n.title === 'Half edited')?.body.text).toBe('first and second');
  await page.reload();
  await settled(page);
  await expect(card(page, 'Half edited')).toContainText('first and second');
});

test('W01: hiding the page stores the draft without waiting for the timer', async ({ page }) => {
  await withoutTimedSave(page);
  await ready(page);
  await page.getByTestId('composer-open').click();
  await page.getByTestId('composer').getByRole('textbox', { name: ui.composer.title }).fill('Switched away');
  expect(await storedTitles(page)).not.toContain('Switched away');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => storedTitles(page)).toContain('Switched away');
});

test('W14: two tabs editing one note keep both fields and stop writing', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Shared', 'body');
  await saved(page);
  const second = await openSecondTab(page);
  await settled(second);
  const here = await openEditor(page, 'Shared');
  const there = await openEditor(second, 'Shared');
  await here.getByRole('textbox', { name: ui.composer.title }).fill('Shared title');
  await expect.poll(() => storedTitles(page)).toContain('Shared title');
  await there.locator('textarea').fill('body from tab two');
  const both = async () => (await db(page)).notes.find((n) => n.title === 'Shared title')?.body.text;
  await expect.poll(both).toBe('body from tab two');
  const { ops } = await db(page);
  await page.waitForTimeout(rules.draftSaveMs * 4);
  expect((await db(page)).ops).toBe(ops);
  await here.getByTestId('editor-close').click();
  await there.getByTestId('editor-close').click();
  await expect(second.getByTestId('note-editor')).toHaveCount(0);
  await saved(second);
  expect(await both()).toBe('body from tab two');
  await second.close();
});
