// A tab that dies while it is saving. Five notes are archived with one key press
// and the page's process is ended before, during or after the save. A tab that
// was not involved then reads the database: the notes and their one undo step
// are stored together, or neither is.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import { rawNote, ready, saved, settled } from './support/app.ts';
import crash from './support/crash.json' with { type: 'json' };

const NAMES = Array.from({ length: crash.notes }, (_, i) => `crash-${i + 1}`);
/** Same origin, so it reads the same database, but the app does not run there. */
const PLAIN_PAGE = '/robots.txt';

/** `archived` = how many of the notes; `steps` = one number for each step in the log, the notes it archives. */
type Stored = { archived: number; steps: number[] };
const NOTHING: Stored = { archived: 0, steps: [] };
const EVERYTHING: Stored = { archived: crash.notes, steps: [crash.notes] };

/** Leaves the database with exactly the five notes and an empty log. */
const startOver = (reader: Page) =>
  reader.evaluate(
    (notes) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['notes', 'ops'], 'readwrite');
          tx.objectStore('ops').clear();
          tx.objectStore('notes').clear();
          for (const n of notes) tx.objectStore('notes').put(n);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    NAMES.map((name) => rawNote(name)),
  );

const stored = (reader: Page) =>
  reader.evaluate(
    () =>
      new Promise<Stored>((resolve, reject) => {
        type Part = { type: string; after?: { archived?: boolean }; ops?: Part[] };
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['notes', 'ops']);
          const notes = tx.objectStore('notes').getAll();
          const log = tx.objectStore('ops').getAll();
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            open.result.close();
            resolve({
              archived: (notes.result as { archived: boolean }[]).filter((n) => n.archived).length,
              steps: (log.result as { op: Part }[]).map(({ op }) => (op.ops ?? [op]).filter((part) => part.after?.archived).length),
            });
          };
        };
      }),
  );

/** Opens the app in a new tab and selects the five notes. */
async function openAndSelect(context: BrowserContext, prepare?: (page: Page) => Promise<unknown>) {
  const page = await context.newPage();
  await prepare?.(page);
  await page.goto('/');
  await settled(page);
  await page.keyboard.press('ControlOrMeta+a');
  await expect(page.locator('[data-testid="note-card"][data-selected="true"]')).toHaveCount(crash.notes);
  return page;
}

/**
 * The two ways a page's process ends here. A crash may first write its memory to
 * disk, ten seconds on some machines; a kill is over at once, so it can be timed.
 */
const ENDS = {
  crash: { method: 'Page.crash', params: {} },
  kill: { method: 'Page.navigate', params: { url: 'chrome://kill' } },
} as const;

/** Returns a function that ends the page's process, with no chance for the page to finish anything. */
async function ender(page: Page, how: keyof typeof ENDS) {
  const cdp = await page.context().newCDPSession(page);
  const { method, params } = ENDS[how];
  return async () => {
    const dead = page.waitForEvent('crash');
    // The page that should answer this is gone.
    cdp.send(method, params).catch(() => undefined);
    await dead;
    await page.close();
  };
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test end the process of a page (CDP)');
});

test('a tab that dies around a save of five notes leaves all five and their undo step, or nothing', async ({ page: reader, context }, info) => {
  test.slow(); // two tabs for each delay
  await ready(reader);
  await reader.goto(PLAIN_PAGE);
  const seen: string[] = [];
  for (const ms of crash.delaysMs) {
    await startOver(reader);
    const page = await openAndSelect(context);
    const end = await ender(page, 'kill');
    // Not awaited: the answer comes only after the page has handled the key.
    page.keyboard.press('e').catch(() => undefined);
    await new Promise((done) => setTimeout(done, ms));
    await end();

    const left = await stored(reader);
    expect([NOTHING, EVERYTHING], `killed ${ms} ms after the key`).toContainEqual(left);
    seen.push(`${ms} ms: ${left.archived}`);

    const again = await context.newPage();
    await again.goto('/');
    await settled(again);
    await expect(again.getByTestId('note-card'), `opened again after ${ms} ms`).toHaveCount(crash.notes - left.archived);
    await again.close();
  }
  info.annotations.push({ type: 'archived after each delay', description: seen.join(', ') });
});

for (const { at, by, ...hold } of crash.holds) {
  test(`a tab that dies while it is writing ${at} leaves nothing of that save, and the next save works`, async ({ page: reader, context }) => {
    test.slow(); // a crash can take ten seconds (ENDS)
    await ready(reader);
    await reader.goto(PLAIN_PAGE);
    await startOver(reader);
    const page = await openAndSelect(context, (p) =>
      // From the chosen write on, one more read is always waiting, so the transaction cannot finish.
      p.addInitScript(({ store, method, nth }) => {
        const proto = IDBObjectStore.prototype;
        const write = proto[method as 'add' | 'put'];
        let calls = 0;
        proto[method as 'add' | 'put'] = function (this: IDBObjectStore, ...args: Parameters<typeof write>) {
          const request = write.apply(this, args);
          if (this.name === store && ++calls === nth) {
            const wait = () => {
              document.documentElement.dataset.held = 'true';
              this.count().onsuccess = wait;
            };
            wait();
          }
          return request;
        };
      }, hold),
    );
    const end = await ender(page, by as keyof typeof ENDS);
    await page.keyboard.press('e');
    await expect(page.locator('html')).toHaveAttribute('data-held', 'true');
    // The page already shows the change; the database does not have it yet.
    await expect(page.getByTestId('note-card')).toHaveCount(0);
    await end();
    expect(await stored(reader)).toEqual(NOTHING);

    const again = await openAndSelect(context);
    await again.keyboard.press('e');
    await expect(again.getByTestId('note-card')).toHaveCount(0);
    await saved(again);
    expect(await stored(reader)).toEqual(EVERYTHING);
    await again.close();
  });
}
