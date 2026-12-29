// Notes in Hebrew or Arabic run from the right, in the fields and on the card. English in the same note keeps its own order.
import { expect, test } from '../alat/gerbang/fixture.ts';
import type { Locator } from '@playwright/test';
import { addNote, ready } from './support/app.ts';

/** Which side of its box a line of text touches. */
const side = (el: Locator, line = 0) =>
  el.evaluate((node, n) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const rows = [...range.getClientRects()].filter((r) => r.width > 0).sort((a, b) => a.top - b.top);
    const row = rows[n]!;
    const box = node.getBoundingClientRect();
    return row.left - box.left > box.right - row.right ? 'right' : 'left';
  }, line);

test('a note in Hebrew or Arabic runs from the right, and English in it still reads from the left', async ({ page, browserName }) => {
  await ready(page);
  const note = await addNote(page, 'רשימת קניות', 'חלב ולחם\nCall Dana\nقهوة');
  const text = note.getByTestId('card-text');
  expect(await side(note.getByRole('heading', { name: 'רשימת קניות' }))).toBe('right');
  expect(await side(text, 0)).toBe('right');
  // WebKit puts every line on the side of the first one.
  if (browserName !== 'webkit') expect(await side(text, 1)).toBe('left');
  expect(await side(text, 2)).toBe('right');
  const english = await addNote(page, 'Shopping', 'Milk and bread');
  expect(await side(english.getByTestId('card-text'))).toBe('left');

  await note.click();
  const fields = page.getByTestId('note-editor').getByRole('textbox');
  for (const field of [fields.nth(0), fields.nth(1)]) {
    expect(await field.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
  }
});
