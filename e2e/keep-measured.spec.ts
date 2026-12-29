// The desktop sizes read from four screenshots that Google published, next to the
// same distances on this page (docs/KEEP-MEASURED.md, ADR 0070).
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import measured from '../docs/keep-measured.json' with { type: 'json' };
import { card, ready, still } from './support/app.ts';

/** The page's own distances, by the names in keep-measured.json. Text is compared by its baseline, as in a picture. */
const onThePage = (page: Page) =>
  page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect();
    const all = (inside: ParentNode, selector: string) => [...inside.querySelectorAll<HTMLElement>(selector)];
    const one = (inside: ParentNode, selector: string) => inside.querySelector<HTMLElement>(selector)!;
    const note = (title: string) => all(document, '[data-testid="note-card"]').find((el) => el.querySelector('h3')?.textContent === title)!;
    const pen = document.createElement('canvas').getContext('2d')!;
    const baseline = (el: Element, line: 0 | -1) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      pen.font = getComputedStyle(el).font;
      return [...range.getClientRects()].at(line)!.top + pen.measureText('x').fontBoundingBoxAscent;
    };

    const composer = box(one(document, '[data-testid="composer"]'));
    const [pinned, others] = all(document, '[data-testid="notes-page"] section') as [HTMLElement, HTMLElement];
    const cards = (section: HTMLElement) => all(section, '[data-testid="note-card"]').map(box);
    const top = (section: HTMLElement) => Math.min(...cards(section).map((q) => q.top));
    const columns = [...new Set(cards(others).map((q) => q.left))].sort((a, b) => a - b);
    const first = cards(others).filter((q) => q.left === columns[0]).sort((a, b) => a.top - b.top);

    const list = note('Gym');
    const rows = all(list, 'li > span').map((el) => baseline(el, 0));
    const chip = box(one(list, '[data-testid="label-chip"]'));
    const plain = note('Trip to Penang');
    const text = one(plain, 'p');
    return {
      header: box(one(document, 'header')).bottom,
      // Line to line, as in the pictures: the header's own line is 1 px high.
      headerToComposer: composer.top - box(one(document, 'header')).bottom + 0.5,
      composerWidth: composer.width,
      composerHeight: composer.height,
      composerToTitle: baseline(one(pinned, 'h2'), 0) - composer.bottom,
      titleToCards: top(pinned) - baseline(one(pinned, 'h2'), 0),
      sectionToSection: top(others) - Math.max(...cards(pinned).map((q) => q.bottom)),
      cardWidth: box(list).width,
      columnGap: columns[1]! - columns[0]! - box(list).width,
      rowGap: first[1]!.top - first[0]!.bottom,
      noteTitle: baseline(one(list, 'h3'), 0) - box(list).top,
      titleToText: baseline(text, 0) - baseline(one(plain, 'h3'), 0),
      textLine: (baseline(text, -1) - baseline(text, 0)) / (Math.round(box(text).height / 20) - 1),
      titleToRow: rows[0]! - baseline(one(list, 'h3'), 0),
      rowToRow: rows[1]! - rows[0]!,
      textToEnd: box(plain).bottom - baseline(text, -1),
      rowToChip: chip.top - rows.at(-1)!,
      chipHeight: chip.height,
      chipLeft: chip.left - box(list).left,
      chipToEnd: box(list).bottom - chip.bottom,
    };
  });

test('desktop sizes are within 1 px of the ones on Google’s own screenshots', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no published picture shows the phone layout');
  await ready(page);
  const ours: Record<string, number> = await onThePage(page);
  await card(page, 'Packing').getByText('Packing').click();
  const editor = page.getByRole('dialog');
  await still(page);
  ours.editorWidth = (await editor.boundingBox())!.width;
  const rows = await editor.getByTestId('list-item').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  ours.editorRow = rows[1]! - rows[0]!;

  expect(Object.keys(ours).sort()).toEqual(measured.sizes.map((s) => s.id).sort());
  // Written so that a size that could not be read (NaN) is far too.
  const far = measured.sizes.filter((s) => !(Math.abs(ours[s.id]! - s.google) <= measured.withinPx));
  expect(far.map((s) => `${s.id}: ${s.google} there, ${ours[s.id]} here`)).toEqual([]);
});
