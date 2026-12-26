// Runs the checks one after another in short slices, on a copy of the demo notes.
import layout from '../data/layout.json';
import seedJson from '../data/seed.json';
import settings from '../data/checkRun.json';
import { materialize, type Seed } from '../data/seed.ts';
import { layouts, replay, type Check, type Outcome } from './checks.ts';
import { random } from './random.ts';
import { tabs } from './tabs.ts';
import { storageCheck } from './storageCheck.ts';

export const CHECK_IDS = ['replay', 'layout', 'storage', 'tabs'] as const;
export type CheckId = (typeof CHECK_IDS)[number];
export type Results = Partial<Record<CheckId, Outcome>>;

const pause = () => new Promise<void>((done) => setTimeout(done, 0));

/** Drives a check to its end, giving the browser a turn after every `sliceMs`; null when `stopped`. */
export async function inSlices(check: Check, sliceMs: number, stopped: () => boolean = () => false): Promise<Outcome | null> {
  let since = performance.now();
  for (;;) {
    const step = check.next();
    if (step.done) return step.value;
    if (performance.now() - since < sliceMs) continue;
    await pause();
    if (stopped()) return null;
    since = performance.now();
  }
}

export function withLimit<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${ms / 1000} s`)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/** Reports each result as it arrives. A check that throws has failed; the others still run. */
export async function runChecks(seed: number, onResult: (id: CheckId, outcome: Outcome) => void, stopped: () => boolean): Promise<void> {
  const start = materialize(seedJson as Seed, new Date(settings.startAt));
  const work: Record<CheckId, () => Promise<Outcome | null>> = {
    replay: () => inSlices(replay(start, random(seed), settings), settings.sliceMs, stopped),
    layout: () => inSlices(layouts(random(seed), settings, layout), settings.sliceMs, stopped),
    storage: () => withLimit(storageCheck(settings.database, start), settings.storageTimeoutMs),
    tabs: () => inSlices(tabs(start, random(seed), settings), settings.sliceMs, stopped),
  };
  for (const id of CHECK_IDS) {
    const outcome = await work[id]().catch((e: unknown): Outcome => ({ ok: false, key: 'broke', values: { reason: e instanceof Error ? e.message : String(e) } }));
    if (!outcome || stopped()) return;
    onResult(id, outcome);
  }
}
