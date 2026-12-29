// `npm run pictures` publishes what it sees, so it must notice a page that is not
// fit to show: a card cut off by the window, or the logo or event label hidden.
import { expect, test } from '@playwright/test';
import { asksToSignIn, cutOff, hidden, measure } from '../alat/tangkap/pictures.ts';
import list from '../alat/tangkap/pictures.json' with { type: 'json' };

test('the picture tool refuses a cut card, a hidden logo or label, and a sign-in page', async ({ page }) => {
  const parts = ['logo', 'event-label'];
  await page.setViewportSize({ width: 1440, height: 1160 });
  await page.goto('/');
  await expect(page.locator(list.card).first()).toBeVisible();
  await expect.poll(() => cutOff(page, list.card)).toEqual([]);
  expect(await hidden(page, parts)).toEqual([]);

  // The numbers on the rules slide stand where the page has these elements (ADR 0054).
  const marks = list.pictures.flatMap((p) => ('marks' in p && p.marks ? [p.marks] : []));
  expect(marks).toHaveLength(1);
  const places = await measure(page, marks[0]!);
  expect(places['Trash']).toEqual(await page.locator('#drawer a[href="/trash"]').boundingBox());
  await expect(measure(page, { Card: list.card })).rejects.toThrow('Card must be one visible element');
  await expect(measure(page, { None: '#none' })).rejects.toThrow('found 0');

  await page.setViewportSize({ width: 1440, height: 600 });
  await expect.poll(() => cutOff(page, list.card)).toContain('Packing');

  await page.locator(list.card).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => hidden(page, parts)).toContain('logo');
  await page.keyboard.press('Escape');
  await page.getByTestId('event-label').evaluate((el) => (el.style.display = 'none'));
  await expect.poll(() => hidden(page, parts)).toEqual(['event-label']);

  // A proof picture must show the project, not its sign-in form (ADR 0053).
  expect(await asksToSignIn(page)).toBe(false);
  await page.getByTestId('event-label').evaluate((el) => el.after(Object.assign(document.createElement('input'), { type: 'password' })));
  expect(await asksToSignIn(page)).toBe(true);
});
