// "Run the checks here": the results fill in like a checklist note, ticked as
// each check passes. The seed is shown and can be typed, so a run can be repeated.
import { useEffect, useRef, useState } from 'react';
import about from '../data/about.json';
import settings from '../data/checkRun.json';
import { CHECK_IDS, runChecks, type CheckId, type Results } from '../checks/run.ts';
import { Icon } from '../ui/Icon.tsx';
import { fill, readSeed } from './text.ts';
import styles from './CheckPanel.module.css';

const words = about.checks;
const newSeed = () => String(Math.floor(Math.random() * (settings.seedMax + 1)));

type Run = { results: Results; seconds: number | null };

/** With `start`, the checks run on arrival, in sight. */
export function CheckPanel({ start: atOnce }: { start: boolean }) {
  const [seed, setSeed] = useState(newSeed);
  const [run, setRun] = useState<Run | null>(null);
  const gone = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const running = run !== null && run.seconds === null;
  const failures = Object.values(run?.results ?? {}).filter((r) => !r.ok).length;
  const state = !run || running ? 'open' : failures ? 'failed' : 'passed';

  async function start() {
    if (running) return;
    const used = readSeed(seed, settings.seedMax) ?? Number(newSeed());
    setSeed(String(used));
    const results: Results = {};
    setRun({ results, seconds: null });
    const since = performance.now();
    await runChecks(
      used,
      (id: CheckId, outcome) => {
        results[id] = outcome;
        setRun({ results: { ...results }, seconds: null });
      },
      () => gone.current,
    );
    if (!gone.current) setRun({ results: { ...results }, seconds: Number(((performance.now() - since) / 1000).toFixed(1)) });
  }

  useEffect(() => {
    if (!atOnce) return;
    button.current?.focus({ preventScroll: true });
    button.current?.form?.scrollIntoView({ block: 'start' });
    void start();
    // Once, on arrival: a new render must not start another run.
  }, [atOnce]);

  const summary = !run
    ? ''
    : running
      ? words.running
      : failures
        ? fill(words.failed, { count: failures, total: CHECK_IDS.length })
        : fill(words.passed, { total: CHECK_IDS.length, seconds: run.seconds ?? 0 });

  return (
    <div data-part="CheckPanel">
      <p>{fill(words.text, { changes: settings.changes })}</p>
      <form
        className={styles.controls}
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <button ref={button} type="submit" className={styles.run} aria-disabled={running || undefined} data-testid="run-checks">
          {words.run}
        </button>
        <label className={styles.seed}>
          {words.seed}
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            inputMode="numeric"
            autoComplete="off"
            maxLength={String(settings.seedMax).length}
            aria-describedby="seed-hint"
            data-testid="check-seed"
          />
        </label>
        <button type="button" className={styles.quiet} onClick={() => setSeed(newSeed())} data-testid="new-seed">
          {words.newSeed}
        </button>
        <span id="seed-hint" className={styles.hint}>
          {words.seedHint}
        </span>
      </form>
      <div className={styles.note} data-color={state === 'passed' ? 'green' : state === 'failed' ? 'red' : 'default'} data-state={state} data-testid="check-results">
        <ul className={styles.list}>
          {CHECK_IDS.map((id) => {
            const outcome = run?.results[id];
            return (
              <li key={id} className={styles.item} data-ok={outcome?.ok} data-testid={`check-${id}`}>
                <Icon name={!outcome ? 'check_box_outline_blank' : outcome.ok ? 'check_box' : 'close'} size={20} />
                <span>
                  {fill(words.items[id], settings as unknown as Record<string, number>)}
                  {outcome && <span className={styles.detail}>{fill(words.outcomes[outcome.key as keyof typeof words.outcomes], outcome.values)}</span>}
                </span>
              </li>
            );
          })}
        </ul>
        <p className={styles.summary} role="status" data-testid="check-summary">
          {summary}
        </p>
      </div>
    </div>
  );
}
