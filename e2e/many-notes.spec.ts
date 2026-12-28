// A large collection: one more note reads one card, not all of them, and shows
// at once. The time limit is wide, for a busy build machine; the measured times
// are in ADR 0062.
import { expect, test } from '../alat/gerbang/fixture.ts';
import many from './support/manyNotes.json' with { type: 'json' };
import { card, noteCount, saved, still } from './support/app.ts';
import { readyWithNotes, timeNewNote } from './support/many.ts';

test(`with ${many.notes} notes, a new note shows at once and only its own card is measured and drawn`, async ({ page }) => {
  test.setTimeout(many.testTimeoutMs);
  await readyWithNotes(page, many.notes);
  expect(await noteCount(page)).toBe(many.notes);
  const { ms, read, redrawn, hidden } = await timeNewNote(page, 'One more');
  expect(read).toBeGreaterThan(0);
  expect(read).toBeLessThanOrEqual(many.cardsMeasured);
  expect(redrawn).toBe(0);
  expect(hidden).toBe(false);
  expect(ms).toBeLessThanOrEqual(many.limitMs);
  await still(page);
  // The new card is first, and the card it pushed down starts below it.
  const added = (await card(page, 'One more').boundingBox())!;
  const below = await page.getByTestId('note-card').evaluateAll(
    (cards, x) => cards.map((c) => c.getBoundingClientRect()).filter((r) => Math.abs(r.x - x) < 1).map((r) => ({ top: r.top, bottom: r.bottom })).sort((a, b) => a.top - b.top),
    added.x,
  );
  expect(below[0]!.top).toBeCloseTo(added.y, 0);
  for (let i = 1; i < below.length; i++) expect(below[i]!.top).toBeGreaterThan(below[i - 1]!.bottom);
  await saved(page);
});

test('a card is measured again when its note or its labels change, and the cards below follow', async ({ page }) => {
  await readyWithNotes(page, 12);
  const first = page.getByTestId('note-card').first();
  const id = await first.getAttribute('data-note-id');
  const gaps = () =>
    page.getByTestId('note-card').evaluateAll((cards) => {
      const boxes = cards.map((c) => c.getBoundingClientRect());
      return boxes
        .map((b) => boxes.filter((o) => Math.abs(o.x - b.x) < 1 && o.top > b.top).sort((p, q) => p.top - q.top)[0]?.top! - b.bottom)
        .filter((gap) => !Number.isNaN(gap))
        .map(Math.round);
    });
  const even = [...new Set(await gaps())];
  expect(even).toHaveLength(1);
  const before = (await first.boundingBox())!.height;
  await first.click({ position: { x: 40, y: 16 } });
  await page.getByTestId('note-editor').getByPlaceholder('Title', { exact: true }).fill('A title that is long enough to need three lines on a card of this width, whatever the device');
  await page.getByTestId('editor-close').click();
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  await expect.poll(async () => (await page.locator(`[data-note-id="${id}"]`).boundingBox())!.height).toBeGreaterThan(before);
  await expect.poll(async () => [...new Set(await gaps())]).toEqual(even);
});
