// Every card, button and link shows a 2 px ring when the keyboard reaches it.
// Each view and each open panel is walked in full, so a control added later
// without a ring fails here.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready } from './support/app.ts';

const RING_PX = 2;
const CONTROLS = 'button, a[href], [data-testid="note-card"], [role="menuitem"]';

/** Focuses every control inside `root` as the keyboard would; returns how many took focus and which showed no ring. */
async function walk(page: Page, root: Locator) {
  await expect(root).toBeVisible();
  await page.keyboard.press('Tab'); // the browser now draws focus the way it does for a keyboard
  return root.evaluate(
    (el, [selector, px]) => {
      const bare: string[] = [];
      let seen = 0;
      for (const c of el.querySelectorAll<HTMLElement>(selector)) {
        c.focus({ preventScroll: true });
        if (document.activeElement !== c) continue; // hidden or disabled
        seen++;
        const s = getComputedStyle(c);
        const drawn = s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= px && s.outlineColor !== 'rgba(0, 0, 0, 0)';
        if (!drawn) bare.push(`${c.getAttribute('data-testid') ?? c.getAttribute('aria-label') ?? c.textContent?.slice(0, 40)}: ${s.outline}`);
      }
      return { seen, bare };
    },
    [CONTROLS, RING_PX] as const,
  );
}

async function expectRings(page: Page, root: Locator, where: string) {
  const { seen, bare } = await walk(page, root);
  expect(seen, `${where}: controls that took focus`).toBeGreaterThan(0);
  expect(bare, `${where}: controls without a ${RING_PX} px ring`).toEqual([]);
}

for (const path of ['/', '/?dossier', '/search', '/archive', '/trash', '/label/Personal']) {
  test(`every card, button and link on ${path} has a focus ring`, async ({ page }) => {
    await ready(page, path);
    await expectRings(page, page.locator('body'), path);
  });
}

test('every button and link on /about has a focus ring', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('button', { name: /run the checks/i })).toBeVisible();
  await expectRings(page, page.locator('body'), '/about');
});

test('every button and link on /two-tabs has a focus ring', async ({ page }) => {
  await page.goto('/two-tabs');
  await expect(page.getByTestId('two-tabs-play')).toBeEnabled();
  await expectRings(page, page.locator('body'), '/two-tabs');
});

test('the settings menu and its dialogs have focus rings', async ({ page }) => {
  await ready(page);
  await page.getByTestId('settings-trigger').click();
  await expectRings(page, page.getByRole('menu'), 'settings menu');
  await page.getByTestId('settings-open').click();
  await expectRings(page, page.getByTestId('settings-dialog'), 'settings dialog');
});

test('the editor and the panels it opens have focus rings', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Rings', 'milk');
  await card(page, 'Rings').click();
  const editor = page.getByTestId('note-editor');
  await expectRings(page, editor, 'editor');

  await editor.getByTestId('color-trigger').click();
  await expectRings(page, page.getByTestId('color-panel'), 'colours');
  await page.keyboard.press('Escape');

  await editor.getByRole('button', { name: ui.card.remind }).click();
  const reminder = page.getByTestId('reminder-panel');
  await expectRings(page, reminder, 'reminder menu');
  await page.getByTestId('reminder-pick').click();
  await expect(page.getByTestId('reminder-save')).toBeVisible();
  await expectRings(page, reminder, 'reminder form');
  await page.keyboard.press('Escape');

  await editor.getByTestId('more-trigger').click();
  await expectRings(page, page.getByTestId('more-panel'), 'more menu');
  await page.getByTestId('more-labels').click();
  await page.getByTestId('label-picker-input').fill('A label nobody has');
  await expect(page.getByTestId('label-picker-create')).toBeVisible();
  await expectRings(page, page.getByTestId('label-picker'), 'label picker');
});
