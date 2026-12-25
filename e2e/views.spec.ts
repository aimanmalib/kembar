// P1e views: the editor modal (V07), palette light and dark (V08), menus and
// popovers (V09), dialogs (V10), search with chips (V11), empty states
// (V12), the dark theme on every view (V13), the full phone frame (V14) and
// the snackbar (V15). Every toolbar control either acts or says "Not in this
// build" (K19). Captures of OUR clone go to laporan/kita/ (K6).
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import rules from '../src/data/rules.json' with { type: 'json' };
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, saved, shot, still } from './support/app.ts';

const firstTitle = seed.notes.find((n) => n.title)!.title;

async function dark(page: Page) {
  await page.addInitScript(([key]) => localStorage.setItem(key!, JSON.stringify({ layout: 'grid', theme: 'dark' })), [rules.prefsKey]);
}

async function noOverflow(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
}

/** Every element inside `root` fits horizontally inside the viewport. */
async function fitsViewport(root: Locator) {
  const out = await root.evaluate((el) => {
    const w = document.documentElement.clientWidth;
    return [...el.querySelectorAll('*')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && (r.left < -0.5 || r.right > w + 0.5)).length;
  });
  expect(out, 'elements outside the viewport').toBe(0);
}

/** Relative luminance contrast of an element's text against its painted background chain. */
async function contrastOf(target: Locator) {
  return target.evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    let bg: number[] | null = null;
    for (let n: Element | null = el; n && !bg; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c.length >= 3 && (c[3] ?? 1) > 0.5) bg = c;
    }
    const fg = parse(getComputedStyle(el).color);
    const [a, b] = [lum(fg), lum(bg ?? [255, 255, 255])].sort((x, y) => y - x);
    return (a! + 0.05) / (b! + 0.05);
  });
}

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop views; the phone frame has its own test');

  test('V07: the editor modal shows title, body, toolbar and the "Edited …" footer', async ({ page }, info) => {
    await ready(page);
    await card(page, firstTitle).click();
    const editor = page.getByTestId('note-editor');
    await expect(editor).toBeVisible();
    await expect(editor.getByTestId('edited')).toHaveText(/\S/);
    await still(page);
    const box = (await editor.boundingBox())!;
    expect(Math.round(box.width)).toBeLessThanOrEqual(600);
    // The editor is centred over a scrim.
    expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThanOrEqual(2);
    await checkA11y(page, info, 'V07 editor');
    await shot(page, info, 'V07-editor');
  });

  test('V08 V13: every palette colour is readable in light and dark', async ({ page }, info) => {
    test.setTimeout(120_000); // eight views and two axe passes
    for (const theme of ['light', 'dark'] as const) {
      if (theme === 'dark') await dark(page);
      await ready(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const c = card(page, firstTitle);
      await c.hover();
      await c.getByTestId('color-trigger').click();
      const panel = page.getByTestId('color-panel');
      await expect(panel).toBeVisible();
      await shot(page, info, `V08-palette-${theme}`);
      const swatches = panel.getByRole('radio');
      const n = await swatches.count();
      expect(n).toBeGreaterThanOrEqual(12);
      // Paint the card with each colour and check its text stays readable.
      for (let i = 0; i < n; i++) {
        if (!(await panel.isVisible())) {
          await c.hover();
          await c.getByTestId('color-trigger').click();
        }
        await panel.getByRole('radio').nth(i).click();
        const ratio = await contrastOf(c.getByText(firstTitle, { exact: true }).first());
        expect(ratio, `${theme} colour ${i}`).toBeGreaterThanOrEqual(4.5);
      }
      await page.keyboard.press('Escape');
    }
  });

  test('V09: More menu, label picker and settings menu open as popovers and close with Escape', async ({ page }, info) => {
    await ready(page);
    const c = card(page, firstTitle);
    await c.hover();
    await c.getByTestId('more-trigger').click();
    const more = page.getByTestId('more-panel');
    await expect(more).toBeVisible();
    await shot(page, info, 'V09-more');
    await more.getByTestId('more-labels').click();
    await expect(page.getByTestId('label-picker')).toBeVisible();
    await checkA11y(page, info, 'V09 label picker');
    await shot(page, info, 'V09-labels');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('label-picker')).toHaveCount(0);
    await page.getByTestId('settings-trigger').click();
    await expect(page.getByTestId('theme-toggle')).toBeVisible();
    await shot(page, info, 'V09-settings');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('theme-toggle')).toHaveCount(0);
    await expect(page.getByTestId('settings-trigger')).toBeFocused();
  });

  test('V10: Edit labels and Delete forever dialogs', async ({ page }, info) => {
    await ready(page);
    await page.getByTestId('edit-labels').click();
    const labels = page.getByTestId('edit-labels-dialog');
    await expect(labels).toBeVisible();
    await checkA11y(page, info, 'V10 edit labels');
    await shot(page, info, 'V10-edit-labels');
    await page.getByTestId('edit-labels-done').click();
    await expect(labels).toHaveCount(0);

    await addNote(page, 'Doomed note');
    const doomed = card(page, 'Doomed note');
    await doomed.hover();
    await doomed.getByRole('button', { name: ui.card.trash }).click();
    await saved(page);
    await page.goto('/trash');
    await card(page, 'Doomed note').hover();
    await card(page, 'Doomed note').getByRole('button', { name: ui.card.deleteForever }).click();
    await expect(page.getByTestId('confirm-ok')).toBeVisible();
    await checkA11y(page, info, 'V10 delete forever');
    await shot(page, info, 'V10-delete-forever');
  });

  test('V11: the search page shows type, label and colour chips, then results', async ({ page }, info) => {
    await ready(page);
    await page.getByTestId('search-input').click();
    await expect(page.getByTestId('search-facets')).toBeVisible();
    await expect(page.getByTestId('facet-type').first()).toBeVisible();
    await shot(page, info, 'V11-search-chips');
    await page.getByTestId('search-input').fill(firstTitle.slice(0, 4));
    await expect(card(page, firstTitle)).toBeVisible();
    await shot(page, info, 'V11-search-results');
    await page.getByTestId('search-input').fill('zzqqxx-no-such-note');
    await expect(page.getByTestId('empty-state')).toContainText(ui.empty.search);
  });

  test('V12 V13: Reminders, Archive, Trash and a label view show their empty states in light and dark', async ({ page }, info) => {
    await ready(page);
    await page.getByTestId('edit-labels').click();
    await page.getByTestId('new-label').fill('zz-empty');
    await page.getByTestId('new-label').press('Enter');
    await expect(page.getByTestId('drawer').getByRole('link', { name: 'zz-empty' })).toHaveCount(1);
    await saved(page);
    for (const theme of ['light', 'dark'] as const) {
      if (theme === 'dark') await dark(page);
      for (const [path, kind] of [
        ['/reminders', 'reminders'],
        ['/archive', 'archive'],
        ['/trash', 'trash'],
        ['/label/zz-empty', 'label'],
      ] as const) {
        await ready(page, path);
        if (kind === 'trash' && (await page.getByTestId('note-card').count()) > 0) continue;
        if (kind === 'reminders' && (await page.getByTestId('note-card').count()) > 0) continue;
        const empty = page.getByTestId('empty-state');
        await expect(empty).toContainText(ui.empty[kind]);
        expect(await contrastOf(empty.locator('p'))).toBeGreaterThanOrEqual(3);
        await shot(page, info, `V12-${kind}-${theme}`);
      }
      await ready(page, '/');
      await checkA11y(page, info, `V13 notes ${theme}`);
      await shot(page, info, `V13-notes-${theme}`);
    }
  });

  test('V15: the snackbar appears bottom-left with Undo and goes away', async ({ page }, info) => {
    await ready(page);
    const c = card(page, firstTitle);
    await c.hover();
    await c.getByRole('button', { name: ui.card.archive }).click();
    const toast = page.getByTestId('toast');
    await expect(toast).toBeVisible();
    await expect(page.getByTestId('toast-undo')).toBeVisible();
    const box = (await toast.boundingBox())!;
    expect(box.x).toBeLessThan(720);
    expect(box.y + box.height).toBeGreaterThan(900 - 120);
    await shot(page, info, 'V15-toast');
    await page.getByTestId('toast-undo').click();
    await expect(card(page, firstTitle)).toBeVisible();
  });

  test('K19: every composer, card and editor tool either acts or is marked "Not in this build"', async ({ page }) => {
    test.setTimeout(180_000); // one reload per tool press
    await ready(page);
    const notBuilt = page.locator('[data-not-built]');
    for (const b of await notBuilt.all()) {
      await expect(b).toHaveAttribute('aria-disabled', 'true');
      await expect(b).toHaveAttribute('title', new RegExp(ui.notBuilt));
    }

    // Each working tool changes something on screen when pressed.
    const changes = async (button: Locator) => {
      await page.evaluate(() => {
        const w = window as unknown as { __mut: number; __obs?: MutationObserver };
        w.__mut = 0;
        w.__obs?.disconnect();
        w.__obs = new MutationObserver((m) => (w.__mut += m.length));
        w.__obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      });
      await button.click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __mut: number }).__mut)).toBeGreaterThan(0);
    };

    // A fresh note per press: archive and trash take the card off the page.
    let n = 0;
    const fresh = async () => {
      await ready(page);
      return addNote(page, `Tool check ${++n}`, 'body');
    };
    const toolbars: (() => Promise<Locator>)[] = [
      async () => {
        const c = await fresh();
        await c.hover();
        return c.getByTestId('card-tools');
      },
      async () => {
        await (await fresh()).click();
        return page.getByTestId('note-editor');
      },
      async () => {
        await ready(page);
        await page.getByTestId('composer-open').click();
        return page.getByTestId('composer');
      },
    ];
    for (const open of toolbars) {
      const labels = await (
        await open()
      )
        .locator('button:not([data-not-built])[aria-label]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!));
      expect(labels.length).toBeGreaterThan(0);
      for (const label of labels) {
        const button = (await open()).locator(`button:not([data-not-built])[aria-label="${label}"]`).first();
        if (await button.isDisabled()) continue; // undo/redo before any edit
        if (label === ui.composer.addImage) {
          // Its result is the browser's own file dialog, outside the page.
          const chooser = page.waitForEvent('filechooser');
          await button.click();
          await chooser;
          continue;
        }
        await changes(button);
      }
    }
  });
});

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone frame (V14) runs on the iPhone 13 project');

  test('V14: the editor fills the screen; menus fit after scrolling; light and dark', async ({ page }, info) => {
    test.setTimeout(90_000); // two themes and a 320 px pass on WebKit
    for (const theme of ['light', 'dark'] as const) {
      if (theme === 'dark') await dark(page);
      await ready(page);
      await page.evaluate(() => window.scrollTo(0, 400));
      await card(page, firstTitle).click();
      const editor = page.getByTestId('note-editor');
      await expect(editor).toBeVisible();
      await still(page);
      const box = (await editor.boundingBox())!;
      const vw = page.viewportSize()!.width;
      expect(Math.round(box.width)).toBe(vw);
      expect(Math.round(box.x)).toBe(0);
      await fitsViewport(editor);
      // The toolbar sits at the bottom of the screen, not under the text.
      const close = (await page.getByTestId('editor-close').boundingBox())!;
      expect(close.y + close.height).toBeGreaterThan(page.viewportSize()!.height - 80);
      await shot(page, info, `V14-editor-${theme}`);
      await page.getByTestId('editor-close').click();
      await expect(editor).toHaveCount(0);

      // Touch cards carry no tools; the editor's More menu stays inside the screen.
      await card(page, firstTitle).click();
      await page.getByTestId('note-editor').getByTestId('more-trigger').click();
      const more = page.getByTestId('more-panel');
      await expect(more).toBeVisible();
      await fitsViewport(more);
      await shot(page, info, `V14-more-${theme}`);
      await page.keyboard.press('Escape');
      await page.getByTestId('editor-close').click();

      // The settings menu opened after scrolling stays inside the screen.
      await page.evaluate(() => window.scrollTo(0, 400));
      await page.getByTestId('settings-trigger').click();
      await expect(page.getByTestId('theme-toggle')).toBeVisible();
      await fitsViewport(page.getByRole('menu'));
      await page.keyboard.press('Escape');
      await noOverflow(page);
    }
    await page.setViewportSize({ width: 320, height: 700 });
    await card(page, firstTitle).click();
    await fitsViewport(page.getByTestId('note-editor'));
    await noOverflow(page);
  });
});
