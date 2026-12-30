// Motion and keyboard (M01-M10). Motion is recorded in the page as it
// starts: which animations run, on what, and what reduced motion leaves. Keyboard tests drive the app with keys only, from the shortcut list.
import type { Page } from '@playwright/test';
import { checkA11y, expect, expectReducedMotion, test } from '../alat/gerbang/fixture.ts';
import shortcuts from '../src/data/shortcuts.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, settled, shot, still } from './support/app.ts';
import { type Motion, motions, recordMotion } from './support/motion.ts';

/** Waits for an animation that matches; the record keeps it after it has ended. */
const expectMotion = (page: Page, match: (m: Motion) => boolean) => expect.poll(async () => (await motions(page)).some(match)).toBe(true);
const editorMoves = (m: Motion) => m.target === 'note-editor' && m.props.includes('transform');

const focusedNoteId = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.noteId ?? null);
const cardIds = (page: Page) =>
  page.locator('#app [data-testid="note-card"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.noteId));

test('M04 phone: the drawer slides in', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await ready(page);
  await recordMotion(page);
  await page.getByTestId('main-menu').click();
  await expectMotion(page, (m) => m.name.includes('k-slide-in') && m.props.includes('transform'));
  await expect(page.getByTestId('drawer')).toBeVisible();
});

test('M01: the editor closes, with its edit stored, also when its animation never moves', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Frozen');
  await card(page, 'Frozen').click();
  const dialog = page.getByTestId('note-editor');
  await dialog.getByRole('textbox', { name: ui.composer.title }).fill('Closed anyway');
  // As in a browser that is too busy to draw: every animation started from here stays at its first frame.
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      return animation;
    };
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await reloadSaved(page);
  await expect(card(page, 'Closed anyway')).toHaveCount(1);
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop motion and keyboard; the phone drawer has its own test');

  test('M01 + M08: a card grows into the editor, shrinks back, and focus returns to it', async ({ page }) => {
    await ready(page);
    const first = page.getByTestId('note-card').first();
    await recordMotion(page);
    await first.click();
    const dialog = page.getByTestId('note-editor');
    await expect(dialog).toBeVisible();
    await expectMotion(page, editorMoves);

    // M08: Tab stays inside the modal.
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true);

    await recordMotion(page);
    await page.keyboard.press('Escape');
    await expectMotion(page, editorMoves);
    await expect(dialog).toHaveCount(0);
    await expect(first).toBeFocused();
  });

  test('M10: under reduced motion the editor cross-fades and nothing moves at rest', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await recordMotion(page);
    await page.getByTestId('note-card').first().click();
    await expectMotion(page, (m) => m.target === 'note-editor');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    // Opening and closing: the editor fades, and nothing else about it moves.
    for (const m of (await motions(page)).filter((m) => m.target === 'note-editor')) expect(m.props).toEqual(['opacity']);

    await page.getByTestId('composer-open').click();
    await expectMotion(page, (m) => m.name.includes('k-unfold-fade'));
    expect((await motions(page)).filter((m) => m.props.includes('transform'))).toEqual([]);
    await page.keyboard.press('Escape');
    // Hover a card on purpose (from off-card) so its lift is checked every run,
    // not only when the pointer happens to land on one after the layout moves.
    await page.mouse.move(0, 0);
    await still(page);
    await recordMotion(page);
    await page.getByTestId('note-card').first().hover();
    await still(page);
    expect((await motions(page)).filter((m) => m.target === 'note-card')).toEqual([]);
    // The declared durations too: every transition on a card is 0 under reduce.
    const durations = await page
      .getByTestId('note-card')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((d) => parseFloat(d)));
    expect(durations.every((d) => d === 0)).toBe(true);
    await expectReducedMotion(page, info, 'after editor and composer');
  });

  test('M02: the composer unfolds when opened', async ({ page }) => {
    await ready(page);
    await recordMotion(page);
    await page.getByTestId('composer-open').click();
    await expectMotion(page, (m) => m.name.includes('k-unfold') && m.props.includes('transform'));
  });

  test('M03: keyboard focus shows the card tools and lift that hover shows', async ({ page }) => {
    await ready(page);
    const target = page.getByTestId('note-card').nth(2);
    const look = () =>
      target.evaluate((el) => ({
        shadow: getComputedStyle(el).boxShadow,
        tools: getComputedStyle(el.querySelector('[data-testid="card-tools"]')!).opacity,
      }));
    await target.hover();
    await expect.poll(async () => (await look()).tools).toBe('1');
    await still(page);
    const hovered = await look();
    await page.mouse.move(0, 0);
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await expect(target).toBeFocused();
    await expect.poll(async () => (await look()).tools).toBe('1');
    await expect.poll(async () => (await look()).shadow).toBe(hovered.shadow);
  });

  test('M04: resting the mouse on the collapsed rail expands it over the page', async ({ page }) => {
    await ready(page);
    await page.getByTestId('main-menu').click();
    const drawer = page.getByTestId('drawer');
    await expect(drawer).toHaveAttribute('data-open', 'false');
    await still(page);
    const mainX = () => page.getByTestId('notes-page').evaluate((el) => el.getBoundingClientRect().left);
    const before = await mainX();
    await drawer.hover();
    await expect(drawer).toHaveAttribute('data-peek', 'true');
    await expect.poll(() => drawer.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(200);
    await expect(drawer.getByText(ui.nav.archive)).toBeVisible();
    await still(page);
    expect(await mainX()).toBe(before);
    await page.mouse.move(900, 600);
    await expect(drawer).not.toHaveAttribute('data-peek', 'true');
  });

  test('M05: pinning a card makes the others glide to their new places', async ({ page }) => {
    await ready(page);
    await addNote(page, 'Reflow probe');
    await settled(page);
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-settled', 'true');
    const probe = await card(page, 'Reflow probe').getAttribute('data-note-id');
    await card(page, 'Reflow probe').hover();
    await recordMotion(page);
    await card(page, 'Reflow probe').getByTestId('pin').click();
    await expectMotion(page, (m) => m.target === 'note-card' && m.noteId !== probe && m.props.includes('transform'));
  });

  test('M06: the toast leaves with an exit animation, then unmounts', async ({ page }) => {
    await ready(page);
    await addNote(page, 'Toast probe');
    await card(page, 'Toast probe').hover();
    await card(page, 'Toast probe').getByRole('button', { name: ui.card.archive }).click();
    const toast = page.getByTestId('toast');
    await expect(toast).toBeVisible();
    // Record the leaving state from inside the page: on a loaded host the exit
    // can finish before a poll from the test runner sees the attribute.
    await page.evaluate(() => {
      const seen = { leaving: false, animated: false };
      (window as unknown as { __toastLeave: typeof seen }).__toastLeave = seen;
      new MutationObserver(() => {
        const el = document.querySelector<HTMLElement>('[data-testid="toast"][data-leaving="true"]');
        if (!el) return;
        seen.leaving = true;
        if (el.getAnimations().length > 0) seen.animated = true;
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-leaving'] });
    });
    await toast.getByRole('button', { name: ui.toast.close }).click();
    await expect(toast).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __toastLeave: object }).__toastLeave)).toEqual({ leaving: true, animated: true });
  });

  test('M07: navigation, compose, search, view and help shortcuts', async ({ page }, info) => {
    await ready(page);
    const ids = await cardIds(page);
    await page.keyboard.press('j');
    expect(await focusedNoteId(page)).toBe(ids[0]);
    await page.keyboard.press('j');
    expect(await focusedNoteId(page)).toBe(ids[1]);
    await page.keyboard.press('k');
    expect(await focusedNoteId(page)).toBe(ids[0]);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('note-editor')).toBeVisible();
    await page.keyboard.press('Control+Enter');
    await expect(page.getByTestId('note-editor')).toHaveCount(0);

    await page.keyboard.press('c');
    await expect(page.getByTestId('composer')).toHaveAttribute('data-kind', 'text');
    // Keys typed into a field are text, not shortcuts.
    await page.getByRole('textbox', { name: ui.composer.title }).pressSequentially('jk');
    await expect(page.getByRole('textbox', { name: ui.composer.title })).toHaveValue('jk');
    await page.keyboard.press('Escape');
    await page.locator('body').click({ position: { x: 5, y: 890 } });
    await page.keyboard.press('l');
    await expect(page.getByTestId('composer')).toHaveAttribute('data-kind', 'list');
    await page.keyboard.press('Escape');

    await page.locator('body').click({ position: { x: 5, y: 890 } });
    await page.keyboard.press('/');
    await expect(page.getByTestId('search-input')).toBeFocused();
    // Focusing search opens the search page; go back to Notes for the view toggle.
    await ready(page);

    const view = page.getByTestId('others-grid');
    const mode = await view.getAttribute('data-mode');
    await page.keyboard.press('ControlOrMeta+g');
    await expect(view).not.toHaveAttribute('data-mode', mode ?? '');
    await page.keyboard.press('ControlOrMeta+g');
    await expect(view).toHaveAttribute('data-mode', mode ?? '');

    await page.keyboard.press('?');
    const help = page.getByTestId('shortcut-help');
    await expect(help).toBeVisible();
    const total = shortcuts.groups.reduce((n, g) => n + g.shortcuts.length, 0);
    await expect(help.getByTestId('shortcut-row')).toHaveCount(total);
    // Every shortcut is listed; those not built say so, so no key fails silently.
    const unbuilt = help.locator('[data-testid="shortcut-row"][data-built="false"]');
    for (const row of await unbuilt.all()) await expect(row).toContainText(ui.shortcuts.notBuilt);
    await expect(help.locator('[data-id="help"]')).toHaveAttribute('data-built', 'true');
    await checkA11y(page, info, 'M07 shortcut help');
    await page.keyboard.press('Escape');
    await expect(help).toHaveCount(0);
  });

  test('M07: note actions act on the focused card', async ({ page }) => {
    await ready(page);
    await addNote(page, 'Keys probe');
    const probe = card(page, 'Keys probe');
    await probe.focus();
    await page.keyboard.press('f');
    await expect(probe).toHaveAttribute('data-pinned', 'true');
    await expect(probe).toBeFocused();
    await page.keyboard.press('f');
    await expect(probe).toHaveAttribute('data-pinned', 'false');
    await expect(probe).toBeFocused();

    await probe.focus();
    await page.keyboard.press('x');
    await expect(probe).toHaveAttribute('data-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(probe).toHaveAttribute('data-selected', 'false');

    await page.locator('body').click({ position: { x: 5, y: 890 } });
    await page.keyboard.press('ControlOrMeta+a');
    const all = (await cardIds(page)).length;
    await expect(page.locator('#app [data-testid="note-card"][data-selected="true"]')).toHaveCount(all);
    await page.keyboard.press('Escape');

    const before = await cardIds(page);
    const next = before[before.indexOf((await probe.getAttribute('data-note-id')) ?? undefined) + 1];
    expect(next).toBeTruthy();
    await probe.focus();
    await page.keyboard.press('e');
    await expect(probe).toHaveCount(0);
    await expect(page.getByTestId('toast')).toContainText(ui.toast.archived);
    // Focus stays in the grid, on the card that took its place. It moves there in
    // the frame after the card and the toast are drawn, so one reading can be early.
    await expect.poll(() => focusedNoteId(page)).toBe(next);

    await addNote(page, 'Trash probe');
    await card(page, 'Trash probe').focus();
    await page.keyboard.press('#');
    await expect(card(page, 'Trash probe')).toHaveCount(0);
    await expect(page.getByTestId('toast')).toContainText(ui.toast.trashed);
  });

  test('M08: one card per grid is in the Tab order; arrow keys move between cards', async ({ page }, info) => {
    await ready(page);
    const grid = page.getByTestId('others-grid');
    await expect(grid.locator('[data-testid="note-card"][tabindex="0"]')).toHaveCount(1);
    const ids = await grid.getByTestId('note-card').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.noteId));
    await grid.getByTestId('note-card').first().focus();
    await page.keyboard.press('ArrowRight');
    expect(await focusedNoteId(page)).toBe(ids[1]);
    await page.keyboard.press('ArrowLeft');
    expect(await focusedNoteId(page)).toBe(ids[0]);
    await page.keyboard.press('ArrowDown');
    const below = await focusedNoteId(page);
    expect(below).not.toBe(ids[0]);
    // The focused card becomes the grid's Tab stop.
    await expect(grid.locator(`[data-note-id="${below}"]`)).toHaveAttribute('tabindex', '0');
    await expect(grid.locator('[data-testid="note-card"][tabindex="0"]')).toHaveCount(1);
    await shot(page, info, 'M08-roving-focus');
  });

  test('M07: editor shortcut Mod+Shift+8 turns checkboxes on and off', async ({ page }) => {
    await ready(page);
    await addNote(page, 'Checkbox probe', 'one');
    await card(page, 'Checkbox probe').click();
    const dialog = page.getByTestId('note-editor');
    await page.keyboard.press('ControlOrMeta+Shift+8');
    await expect(dialog.getByRole('checkbox').first()).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Shift+8');
    await expect(dialog.getByRole('checkbox')).toHaveCount(0);
  });
});
