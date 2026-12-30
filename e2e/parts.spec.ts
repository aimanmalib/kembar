// "Show the parts": every main component in sight gets a line and a name, the
// page underneath keeps working, and nothing changes until it is asked for.
import type { Locator, Page } from '@playwright/test';
import { toolScreenshot } from '../alat/gerbang/console.ts';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import data from '../src/data/parts.json' with { type: 'json' };
import { card, ready, settled, shot, still } from './support/app.ts';

const layer = (page: Page) => page.getByTestId('parts');

async function show(page: Page) {
  await page.getByTestId('settings-trigger').click();
  await page.getByTestId('parts-menu').click();
  await expect(layer(page)).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

/** What the page shows and what the layer says about it, read in one go. */
const reading = (page: Page) =>
  page.evaluate(() => {
    const area = { w: document.documentElement.clientWidth, h: window.innerHeight };
    const rect = (e: Element) => {
      const { x, y, width: w, height: h } = e.getBoundingClientRect();
      return { x, y, w, h };
    };
    const labels = [...document.querySelectorAll<HTMLElement>('[data-part-name]')].filter((e) => e.style.visibility === 'visible');
    const boxes = labels.map(rect);
    const hits = (a: (typeof boxes)[0], b: (typeof boxes)[0]) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const bar = rect(document.querySelector('[data-testid="event-label"]')!);
    const gear = rect(document.querySelector('[data-testid="settings-trigger"]')!);
    const front = [...document.querySelectorAll('dialog[open], [data-radix-popper-content-wrapper]')].at(-1);
    // Parts whose middle can be hit are in sight, whatever the layer thinks.
    const inSight = [...document.querySelectorAll<HTMLElement>('[data-part]')].filter((e) => {
      const r = rect(e);
      const [x, y] = [r.x + r.w / 2, r.y + r.h / 2];
      if (x <= 0 || y <= 0 || x >= area.w || y >= area.h) return false;
      const hit = document.elementFromPoint(x, y);
      // While a dialog or a panel is open, the parts in the front one are the ones to name (ADR 0038).
      return e.contains(hit) && (!front || front.contains(e));
    });
    return {
      expected: inSight.map((e) => e.dataset.part as string).sort(),
      named: labels.map((e) => e.dataset.partName as string).sort(),
      lines: [...document.querySelectorAll<HTMLElement>('[data-line]')].map((e) => e.dataset.line as string).sort(),
      outside: boxes.filter((b) => b.x < 0 || b.y < 0 || b.x + b.w > area.w || b.y + b.h > area.h).length,
      crossing: boxes.filter((a, i) => boxes.some((b, j) => j > i && hits(a, b))).length,
      // Behind a dialog the gear cannot be used anyway; the label is never covered.
      onControls: boxes.filter((b) => hits(b, bar) || (!front && hits(b, gear))).length,
      // The menu button, the logo with its name, the words of the drawer and the title of /about stay readable.
      onPlace: front
        ? 0
        : [...document.querySelectorAll('[data-testid="main-menu"], [data-testid="logo"], [data-testid="logo"] + span, [data-testid="drawer"] li span, [data-testid="about-page"] h1')]
            .map(rect)
            .filter((k) => k.w > 0 && boxes.some((b) => hits(b, k))).length,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

/** Every part in sight has a line and a name; names are in the window, apart, and off the event label, the settings gear, the logo, the drawer's items and the title of /about. */
async function labelled(page: Page, ...must: string[]) {
  await still(page);
  await expect(async () => {
    const r = await reading(page);
    const missing = [...new Set(r.expected)].filter((n) => r.named.filter((m) => m === n).length < r.expected.filter((m) => m === n).length);
    expect(missing, 'parts without a name').toEqual([]);
    expect(r.named, 'each line has a name').toEqual(r.lines);
    for (const name of must) expect(r.named).toContain(name);
    expect({ outside: r.outside, crossing: r.crossing, onControls: r.onControls, onPlace: r.onPlace, overflow: r.overflow }).toEqual({
      outside: 0,
      crossing: 0,
      onControls: 0,
      onPlace: 0,
      overflow: false,
    });
  }).toPass({ timeout: 10_000 });
}

/** The colour the browser painted just inside the left edge of an element, as rgb(). */
async function colourAt(page: Page, of: Locator) {
  const { x, y, height } = (await of.boundingBox())!;
  const picture = (await toolScreenshot(page)).toString('base64');
  return page.evaluate(
    async ([data, px, py]) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      canvas.drawImage(image, 0, 0);
      const scale = image.width / window.innerWidth;
      const [r, g, b] = canvas.getImageData(Math.round(px * scale), Math.round(py * scale), 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    },
    [picture, x + 2, y + height / 2] as const,
  );
}

test('off until asked for; then each part in sight is named, with its file and state', async ({ page }, info) => {
  await ready(page);
  await expect(layer(page)).toHaveCount(0);
  await show(page);
  await labelled(page, 'App', 'Header', 'SettingsMenu', 'NotesPage', 'Composer', 'NoteGrid', 'NoteCard', 'LabelBar');
  const first = page.locator('[data-part-name="NoteCard"]').first();
  const part = data.parts.find((p) => p.name === 'NoteCard')!;
  await expect(first).toContainText(part.file);
  for (const s of part.state) await expect(first).toContainText(data.states[s as keyof typeof data.states].label);
  await shot(page, info, 'parts');
  await page.evaluate(() => window.scrollBy(0, 300));
  await labelled(page, 'Header', 'NoteCard');
  await page.reload();
  await settled(page);
  await expect(layer(page)).toHaveCount(0);
});

test('is a drawing only: the page under it works, and it follows dialogs and panels', async ({ page }, info) => {
  await ready(page);
  await show(page);
  await expect(layer(page)).toHaveAttribute('aria-hidden', 'true');
  await expect(layer(page)).toHaveCSS('pointer-events', 'none');
  await card(page, 'Birthday').first().click();
  await expect(page.getByTestId('note-editor')).toBeVisible();
  await labelled(page, 'NoteEditor');
  const names = (await reading(page)).named;
  expect(names, 'only the dialog is named, not the page behind it').not.toContain('NoteCard');
  // On top of the dialog and its dimmed backdrop: the picture has the exact colour of a state.
  const chip = page.locator('[data-part-name="NoteEditor"] [data-state]').first();
  expect(await colourAt(page, chip)).toBe(await chip.evaluate((e) => getComputedStyle(e).backgroundColor));
  await shot(page, info, 'parts-editor');
  await page.getByTestId('note-editor').getByTestId('color-trigger').click();
  await labelled(page, 'ColorPicker');
  // Escape belongs to what is open: the panel, then the dialog, then the drawing.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('color-panel')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  await expect(layer(page)).toBeVisible();
  await labelled(page, 'NoteCard');
  await page.keyboard.press('Escape');
  await expect(layer(page)).toHaveCount(0);
});

test('Escape first closes the composer, a selection and the phone drawer', async ({ page }, info) => {
  await ready(page);
  await show(page);
  await page.getByTestId('composer-open').click();
  await page.getByTestId('composer-pin').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('composer')).toHaveAttribute('data-open', 'false');
  await expect(layer(page)).toBeVisible();

  await page.getByTestId('note-card').first().focus();
  await page.keyboard.press('x');
  await expect(page.getByTestId('selection-bar')).toBeVisible();
  await labelled(page, 'SelectionBar');
  expect((await reading(page)).named).not.toContain('SearchBox');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);
  await expect(layer(page)).toBeVisible();

  if (info.project.name.startsWith('webkit')) {
    await page.getByTestId('main-menu').click();
    // The header above the drawer can still be used; the dimmed notes cannot.
    await labelled(page, 'Drawer', 'Header', 'SettingsMenu');
    expect((await reading(page)).named).not.toContain('NoteCard');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'false');
    await expect(layer(page)).toBeVisible();
  }
  await page.getByTestId('settings-trigger').click();
  await expect(page.getByTestId('parts-menu')).toHaveText('Hide the parts');
  await page.getByTestId('parts-menu').click();
  await expect(layer(page)).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`starts from /about, stays on in the notes (${theme})`, async ({ page }, info) => {
    await page.addInitScript((t) => localStorage.setItem('kembar-prefs', JSON.stringify({ theme: t })), theme);
    await page.goto('/about');
    const toggle = page.getByTestId('parts-toggle');
    await toggle.click();
    await expect(toggle).toHaveText('Hide the parts');
    await expect(toggle).toBeFocused();
    await labelled(page, 'AboutPage');
    await checkA11y(page, info, `about with parts ${theme}`);
    await shot(page, info, `parts-about-${theme}`);
    // The way to turn it off stays readable.
    const button = (await toggle.boundingBox())!;
    const covered = await page.locator('[data-part-name]').evaluateAll(
      (els, b) => els.filter((e) => {
        const r = e.getBoundingClientRect();
        return r.x < b.x + b.width && b.x < r.right && r.y < b.y + b.height && b.y < r.bottom;
      }).length,
      button,
    );
    expect(covered).toBe(0);
    await page.getByTestId('run-checks').scrollIntoViewIfNeeded();
    await labelled(page, 'AboutPage', 'CheckPanel');
    await page.getByRole('link', { name: 'the notes' }).click();
    await settled(page);
    await labelled(page, 'NoteCard');
    await page.goBack();
    await toggle.click();
    await expect(layer(page)).toHaveCount(0);
  });

  test(`names every part in a 320 px window (${theme})`, async ({ page }, info) => {
    await page.addInitScript((t) => localStorage.setItem('kembar-prefs', JSON.stringify({ theme: t })), theme);
    await page.setViewportSize({ width: 320, height: 800 });
    await ready(page);
    await expect(page.locator('html')).toHaveAttribute('data-compact', 'true');
    await show(page);
    await labelled(page, 'NoteCard', 'Header');
    await shot(page, info, `parts-320-${theme}`);
    await page.getByTestId('main-menu').click();
    await labelled(page, 'Drawer', 'Header');
    await shot(page, info, `parts-320-drawer-${theme}`);
  });
}

test('names move off words that move or grow under them, though no part changes its box', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await ready(page);
  await show(page);
  await page.getByTestId('main-menu').click();
  await labelled(page, 'Drawer', 'Header');
  // A font that arrives late does this to every word at once; here one word goes exactly under a name.
  const moved = await page.evaluate(() => {
    const name = document.querySelector('[data-part-name="Drawer"]')!.getBoundingClientRect();
    const word = document.querySelector<HTMLElement>('[data-testid="drawer"] li span')!;
    const at = word.getBoundingClientRect();
    word.style.translate = `${name.x - at.x}px ${name.y - at.y}px`;
    return Math.abs(name.x - at.x) + Math.abs(name.y - at.y);
  });
  expect(moved).toBeGreaterThan(0);
  await labelled(page, 'Drawer', 'Header');
});

test('names stay off the words of the drawer when the font arrives late', async ({ page }) => {
  test.slow(); // the app starts while its fonts are held back
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/*.woff2', async (r) => {
    await held;
    await r.continue();
  });
  await page.setViewportSize({ width: 320, height: 800 });
  // Not ready(): a held font keeps the load event from firing.
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 });
  await show(page);
  await page.getByTestId('main-menu').click();
  await labelled(page, 'Drawer', 'Header');
  release();
  await page.evaluate(() => document.fonts.ready);
  await labelled(page, 'Drawer', 'Header');
});

test('names move off words again when the drawing was made with an old position of them', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await ready(page);
  await show(page);
  await page.getByTestId('main-menu').click();
  await labelled(page, 'Drawer', 'Header');
  // WebKit does this at the end of the drawer's slide: a frame sees the word at rest, and the drawing
  // right after it still reads the place before. Here one drawing is given the old place of a moved word.
  await page.evaluate(() => {
    const name = document.querySelector('[data-part-name="Drawer"]')!.getBoundingClientRect();
    const word = document.querySelector<HTMLElement>('[data-testid="drawer"] li span')!;
    const old = word.getBoundingClientRect();
    let inFrame = false;
    let given = false;
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) =>
      real((time) => {
        if (given) {
          delete (word as Partial<HTMLElement>).getBoundingClientRect;
          document.documentElement.dataset.oldPlaceGiven = '';
        }
        inFrame = true;
        run(time);
        inFrame = false;
      });
    // Two frames on, the layer's own loop runs inside the wrapper above.
    real(() =>
      real(() => {
        word.getBoundingClientRect = () => {
          if (inFrame) return Element.prototype.getBoundingClientRect.call(word);
          given = true;
          return old;
        };
        word.style.translate = `${name.x - old.x}px ${name.y - old.y}px`;
      }),
    );
  });
  await expect(page.locator('html')).toHaveAttribute('data-old-place-given', '');
  await labelled(page, 'Drawer', 'Header');
});
