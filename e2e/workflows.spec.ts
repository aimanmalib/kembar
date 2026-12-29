// Workflows on desktop: W01 create, W02 checklist, W03 editor, W04 pin,
// W05 colour, W08 archive, W09 trash. Each test writes through the UI and reads
// back after a reload, so it proves the IndexedDB write too.
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import rules from '../src/data/rules.json' with { type: 'json' };
import type { Locator } from '@playwright/test';
import { addNote, card, noteCount, putRawNote, rawNote, ready, reloadSaved, saved, settled, shot } from './support/app.ts';

test.skip(({ isMobile }) => isMobile, 'desktop workflows; the phone editor has its own test in storage.spec.ts');

const values = (rows: Locator) => expect.poll(() => rows.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)));

test('W01: closing the composer saves the note; an empty draft is discarded', async ({ page }, info) => {
  await ready(page);
  const before = await noteCount(page);
  await page.getByTestId('composer-open').click();
  await page.getByTestId('composer-close').click();
  await expect(page.getByTestId('composer')).toHaveAttribute('data-open', 'false');
  expect(await noteCount(page)).toBe(before);

  await addNote(page, 'Close button note', 'saved by Close');
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Outside click note');
  await page.getByRole('heading', { name: ui.sections.others }).click();
  await expect(card(page, 'Outside click note')).toHaveCount(1);
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Escape note');
  await page.keyboard.press('Escape');
  await expect(card(page, 'Escape note')).toHaveCount(1);
  expect(await noteCount(page)).toBe(before + 3);

  await reloadSaved(page);
  for (const t of ['Close button note', 'Outside click note', 'Escape note']) await expect(card(page, t)).toHaveCount(1);
  // Newest first: the last note saved leads the OTHERS grid.
  await expect(page.getByTestId('others-grid').getByTestId('note-card').first()).toContainText('Escape note');
  await shot(page, info, 'W01-saved');
});

test('W02: a checklist adds, reorders by keyboard and drag, ticks into a checked section, and saves', async ({ page }, info) => {
  await ready(page);
  await page.getByTestId('composer-new-list').click();
  const composer = page.getByTestId('composer');
  await expect(composer).toHaveAttribute('data-kind', 'list');
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Weekend shop');
  await composer.getByTestId('list-add').click();
  await page.keyboard.type('Milk');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Eggs');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Bread');
  const rows = composer.getByTestId('list-item');
  await expect(rows).toHaveCount(3);
  await page.keyboard.press('Alt+ArrowUp');
  await values(rows).toEqual(['Milk', 'Bread', 'Eggs']);
  await expect(rows.nth(1).locator('input')).toBeFocused();

  await rows.nth(2).hover();
  await rows.nth(2).getByTestId('drag-handle').dragTo(rows.nth(0), { targetPosition: { x: 40, y: 2 } });
  await values(rows).toEqual(['Eggs', 'Milk', 'Bread']);

  await rows.nth(1).getByRole('checkbox').click();
  await expect(composer.getByTestId('checked-heading')).toHaveText(ui.editor.checkedSectionOne);
  await values(rows).toEqual(['Eggs', 'Bread', 'Milk']);
  await shot(page, info, 'W02-list-composer');
  await page.getByTestId('composer-close').click();

  const saved = card(page, 'Weekend shop');
  await expect(saved.locator('li')).toHaveText(['Eggs', 'Bread']);
  await expect(saved).toContainText(ui.checkedItems.one);
  await saved.getByRole('checkbox', { name: `${ui.card.tick}: Eggs` }).click();
  await expect(saved).toContainText(ui.checkedItems.many.replace('{n}', '2'));
  await reloadSaved(page);
  await expect(card(page, 'Weekend shop').locator('li')).toHaveText(['Bread']);
});

test('W02: Ctrl+] indents a list item one level (never the first), Ctrl+[ brings it back, and the card keeps it', async ({ page }, info) => {
  await ready(page);
  await page.getByTestId('composer-new-list').click();
  const composer = page.getByTestId('composer');
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Trip plan');
  await composer.getByTestId('list-add').click();
  for (const [n, t] of ['Flights', 'Seats', 'Meals', 'Hotel'].entries()) {
    if (n) await page.keyboard.press('Enter');
    await page.keyboard.type(t);
  }
  const rows = composer.getByTestId('list-item');
  const indented = () => rows.evaluateAll((els) => els.map((e) => e.hasAttribute('data-indent')));
  await rows.nth(0).locator('input').focus();
  await page.keyboard.press('ControlOrMeta+]');
  await expect.poll(indented).toEqual([false, false, false, false]);
  for (const i of [1, 2]) {
    await rows.nth(i).locator('input').focus();
    await page.keyboard.press('ControlOrMeta+]');
  }
  await expect.poll(indented).toEqual([false, true, true, false]);
  await page.keyboard.press('ControlOrMeta+[');
  await expect.poll(indented).toEqual([false, true, false, false]);
  await expect(rows.nth(2).locator('input')).toBeFocused();
  // The indent is real space on screen, read from the token.
  const pad = await rows.nth(1).evaluate((e) => getComputedStyle(e).paddingLeft);
  expect(parseFloat(pad)).toBeGreaterThan(0);
  await expect(rows.nth(1)).toHaveAttribute('aria-level', '2');
  await shot(page, info, 'W02-indent');
  await page.getByTestId('composer-close').click();

  await reloadSaved(page);
  const items = card(page, 'Trip plan').locator('li');
  await expect(items).toHaveText(['Flights', 'Seats', 'Meals', 'Hotel']);
  await expect.poll(() => items.evaluateAll((els) => els.map((e) => e.hasAttribute('data-indent')))).toEqual([false, true, false, false]);
  await checkA11y(page, info, 'indented list card');
});

test('W02: dragging the handle right indents an item, left brings it back, and one Undo reverts the drop', async ({ page }) => {
  await ready(page);
  await putRawNote(
    page,
    rawNote('drag-indent', {
      title: 'Drag indent',
      body: { kind: 'list', items: ['Tent', 'Poles', 'Pegs'].map((text) => ({ id: text, text, checked: false })) },
    }),
  );
  await reloadSaved(page);
  await card(page, 'Drag indent').click();
  const editor = page.getByTestId('note-editor');
  await settled(page);
  const rows = editor.getByTestId('list-item');
  const indented = () => rows.evaluateAll((els) => els.map((e) => e.hasAttribute('data-indent')));
  /** Drags a row's handle sideways by dx, staying on its own row; `during` runs before the drop. */
  const pull = async (n: number, dx: number, during?: () => Promise<void>) => {
    await rows.nth(n).hover();
    const box = (await rows.nth(n).getByTestId('drag-handle').boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 3 });
    await page.mouse.move(x + dx, y, { steps: 3 });
    await during?.();
    await page.mouse.up();
  };
  await pull(1, 30, () => expect.poll(indented).toEqual([false, true, false]));
  await expect.poll(indented).toEqual([false, true, false]);
  await values(rows).toEqual(['Tent', 'Poles', 'Pegs']);
  await pull(0, 30);
  await pull(2, 10);
  await expect.poll(indented).toEqual([false, true, false]);
  // Edits closer than this join one undo step, so the next drop gets its own.
  await page.waitForTimeout(rules.editorHistoryMs);
  await pull(1, -30);
  await expect.poll(indented).toEqual([false, false, false]);
  await editor.getByRole('button', { name: ui.editor.undo }).click();
  await expect.poll(indented).toEqual([false, true, false]);
  await page.getByTestId('editor-close').click();
  await reloadSaved(page);
  await expect(card(page, 'Drag indent').locator('li').nth(1)).toHaveAttribute('data-indent', 'true');
});

test('W02: list settings put new items on top and leave ticked items in place, only after Save', async ({ page }, info) => {
  await ready(page);
  await putRawNote(
    page,
    rawNote('list-settings', {
      title: 'List settings',
      body: { kind: 'list', items: ['One', 'Two', 'Three'].map((text) => ({ id: text, text, checked: text === 'Two' })) },
    }),
  );
  await reloadSaved(page);
  const note = card(page, 'List settings');
  await expect(note.locator('li')).toHaveText(['One', 'Three']);
  const dialog = page.getByTestId('settings-dialog');
  const openSettings = async () => {
    await page.getByTestId('settings-trigger').click();
    await page.getByTestId('settings-open').click();
    await expect(dialog).toBeVisible();
  };
  const newBottom = dialog.getByRole('checkbox', { name: ui.settings.newItemsBottom });
  const checkedBottom = dialog.getByRole('checkbox', { name: ui.settings.checkedItemsBottom });

  await openSettings();
  await checkedBottom.uncheck();
  await page.getByTestId('settings-cancel').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('settings-trigger')).toBeFocused();
  await expect(note.locator('li')).toHaveText(['One', 'Three']);

  await openSettings();
  await expect(checkedBottom).toBeChecked();
  await newBottom.uncheck();
  await checkedBottom.uncheck();
  await checkA11y(page, info, 'settings dialog');
  await shot(page, info, 'W02-settings');
  await page.getByTestId('settings-save').click();
  await expect(note.locator('li')).toHaveText(['One', 'Two', 'Three']);
  await expect(note.getByRole('checkbox', { name: `${ui.card.untick}: Two` })).toBeChecked();
  await expect(note).not.toContainText(ui.checkedItems.one);

  await reloadSaved(page);
  await note.click();
  const editor = page.getByTestId('note-editor');
  await settled(page);
  const rows = editor.getByTestId('list-item');
  await values(rows).toEqual(['One', 'Two', 'Three']);
  await expect(editor.getByTestId('checked-heading')).toHaveCount(0);
  await editor.getByTestId('list-add').click();
  await page.keyboard.type('Zero');
  await values(rows).toEqual(['Zero', 'One', 'Two', 'Three']);
  await checkA11y(page, info, 'editor with ticked items in place');
  await page.getByTestId('editor-close').click();
  await expect(note.locator('li')).toHaveText(['Zero', 'One', 'Two', 'Three']);
});

test('W03: the editor opens from a card, saves edits on close and updates "Edited"', async ({ page }, info) => {
  await ready(page);
  await putRawNote(page, rawNote('old-edit', { title: 'Edit me', updatedAt: '2025-03-03T12:00:00.000Z', createdAt: '2025-03-03T12:00:00.000Z' }));
  await reloadSaved(page);
  await card(page, 'Edit me').click();
  const editor = page.getByTestId('note-editor');
  await expect(editor).toBeVisible();
  await expect(editor.getByTestId('edited')).toContainText('2025');
  await checkA11y(page, info, 'editor dialog');
  await shot(page, info, 'W03-editor');
  await editor.getByRole('textbox', { name: ui.composer.title }).fill('Edited title');
  await editor.getByRole('textbox', { name: ui.composer.placeholder }).fill('New body');
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await expect(card(page, 'Edited title')).toContainText('New body');
  await expect(card(page, 'Edited title')).toBeFocused();

  await card(page, 'Edited title').click();
  await expect(page.getByTestId('note-editor').getByTestId('edited')).not.toContainText('2025');
  await page.getByTestId('editor-close').click();
  await reloadSaved(page);
  await expect(card(page, 'Edited title')).toContainText('New body');

  // Keyboard: Enter on a focused card opens it.
  await card(page, 'Edited title').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('note-editor')).toBeVisible();
});

test('W04 W05: pin moves a note to PINNED and back; the colour palette recolours it', async ({ page }, info) => {
  await ready(page);
  const note = await addNote(page, 'Pin and paint');
  await note.hover();
  await note.getByRole('button', { name: ui.card.pin }).click();
  await expect(page.getByTestId('pinned-grid').getByTestId('note-card').filter({ hasText: 'Pin and paint' })).toHaveCount(1);
  await shot(page, info, 'W04-pinned');

  await card(page, 'Pin and paint').hover();
  await card(page, 'Pin and paint').getByRole('button', { name: ui.card.color }).click();
  const panel = page.getByTestId('color-panel');
  await expect(panel).toBeVisible();
  await checkA11y(page, info, 'colour palette');
  await shot(page, info, 'W05-palette');
  await panel.getByRole('radio', { name: 'Teal' }).click();
  await expect(card(page, 'Pin and paint')).toHaveAttribute('data-color', 'teal');
  await page.keyboard.press('Escape');

  await reloadSaved(page);
  const pinned = page.getByTestId('pinned-grid').getByTestId('note-card').filter({ hasText: 'Pin and paint' });
  await expect(pinned).toHaveAttribute('data-color', 'teal');
  await pinned.hover();
  await pinned.getByRole('button', { name: ui.card.unpin }).click();
  await expect(page.getByTestId('others-grid').getByTestId('note-card').filter({ hasText: 'Pin and paint' })).toHaveCount(1);

  // Same actions from the editor.
  await card(page, 'Pin and paint').click();
  const editor = page.getByTestId('note-editor');
  await editor.getByRole('button', { name: ui.card.pin }).click();
  await editor.getByRole('button', { name: ui.card.color }).click();
  await editor.getByRole('radio', { name: 'Yellow' }).click();
  await page.getByTestId('editor-close').click();
  await expect(page.getByTestId('pinned-grid').getByTestId('note-card').filter({ hasText: 'Pin and paint' })).toHaveAttribute('data-color', 'yellow');
});

test('W08: archive moves a note to Archive and unarchive brings it back', async ({ page }, info) => {
  await ready(page);
  const note = await addNote(page, 'Archive me');
  await note.hover();
  await note.getByRole('button', { name: ui.card.archive }).click();
  await expect(card(page, 'Archive me')).toHaveCount(0);
  await page.getByTestId('drawer').getByRole('link', { name: ui.nav.archive }).click();
  await settled(page);
  await expect(card(page, 'Archive me')).toHaveCount(1);
  await shot(page, info, 'W08-archive');
  await reloadSaved(page);
  await card(page, 'Archive me').hover();
  await card(page, 'Archive me').getByRole('button', { name: ui.card.unarchive }).click();
  await expect(card(page, 'Archive me')).toHaveCount(0);
  await page.getByTestId('drawer').getByRole('link', { name: ui.nav.notes }).click();
  await expect(card(page, 'Archive me')).toHaveCount(1);
});

test('W09: trash, restore, delete forever and Empty Trash (confirmed); old trash is purged on load', async ({ page }, info) => {
  await ready(page);
  for (const t of ['Trash one', 'Trash two', 'Trash three']) {
    const n = await addNote(page, t);
    await n.hover();
    await n.getByRole('button', { name: ui.card.trash }).click();
    await expect(card(page, t)).toHaveCount(0);
  }
  await saved(page);
  await page.goto('/trash');
  await settled(page);
  await expect(page.getByTestId('note-card')).toHaveCount(3);
  await card(page, 'Trash one').getByRole('button', { name: ui.card.restore }).click();
  await expect(card(page, 'Trash one')).toHaveCount(0);

  await card(page, 'Trash two').getByRole('button', { name: ui.card.deleteForever }).click();
  const confirm = page.getByTestId('confirm-dialog');
  await expect(confirm).toContainText(ui.trash.confirmDelete);
  await confirm.getByRole('button', { name: ui.trash.cancel }).click();
  await expect(card(page, 'Trash two')).toHaveCount(1);
  await card(page, 'Trash two').getByRole('button', { name: ui.card.deleteForever }).click();
  await page.getByTestId('confirm-ok').click();
  await expect(card(page, 'Trash two')).toHaveCount(0);

  await page.getByTestId('empty-trash').click();
  await expect(page.getByTestId('confirm-dialog')).toContainText(ui.trash.confirm);
  await checkA11y(page, info, 'empty trash dialog');
  await shot(page, info, 'W09-empty-trash');
  await page.getByTestId('confirm-ok').click();
  await expect(page.getByTestId('empty-state')).toBeVisible();

  const eightDays = new Date(Date.now() - 8 * 86_400_000).toISOString();
  await putRawNote(page, rawNote('expired', { title: 'Expired', trashedAt: eightDays }));
  await putRawNote(page, rawNote('fresh', { title: 'Fresh', trashedAt: new Date().toISOString() }));
  await reloadSaved(page);
  await expect(card(page, 'Fresh')).toHaveCount(1);
  await expect(card(page, 'Expired')).toHaveCount(0);
  await page.goto('/');
  await settled(page);
  await expect(card(page, 'Trash one')).toHaveCount(1);
});
