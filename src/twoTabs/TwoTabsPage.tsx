// /two-tabs: undo with a second tab, shown with two real copies of the app
// (ADR 0064). The table reads the notes in both copies, so it says the same
// whether the steps are played or done by hand. The wording is in ui.json.
import { useCallback, useEffect, useRef, useState } from 'react';
import { copyHome, type Side } from '../app/dossier.ts';
import { withLabel } from '../app/title.ts';
import label from '../data/label.json';
import ui from '../data/ui.json';
import { LabelBar } from '../label/LabelBar.tsx';
import { usePrefs, useThemeAttribute } from '../store/usePrefs.ts';
import { Icon } from '../ui/Icon.tsx';
import { afterText, asWritten, bothUndid, fillTestStore, nowText, playSteps, ROWS, showRows, untouched, watchCopy, type Views } from './copies.ts';
import styles from './TwoTabsPage.module.css';

const words = ui.twoTabs;
const SIDES = ['left', 'right'] as const;
/** Which copy does each step. */
const ACTS: Side[] = ['left', 'right', 'left', 'right'];
const NOTHING_YET: Views = { left: null, right: null };

type Phase = 'filling' | 'open' | 'blocked';

export function TwoTabsPage() {
  useThemeAttribute(usePrefs().theme);
  const frames = useRef<Record<Side, HTMLIFrameElement | null>>({ left: null, right: null });
  // Each opening fills the test store, then loads both copies.
  const [opening, setOpening] = useState(0);
  const [phase, setPhase] = useState<Phase>('filling');
  const [views, setViews] = useState<Views>(NOTHING_YET);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [outcome, setOutcome] = useState('');
  const result = useRef<HTMLParagraphElement>(null);
  const ready = views.left !== null && views.right !== null;

  useEffect(() => {
    document.title = withLabel(`${words.name} · ${label.appName}`, label.titleSuffix);
  }, []);

  const play = useCallback(async () => {
    setPlaying(true);
    try {
      await playSteps(frames.current, setStep);
      setOutcome('played');
    } catch {
      setOutcome(words.stuck);
    } finally {
      setPlaying(false);
      setStep(0);
      // On a phone the last line of the table is below the edge of the screen.
      result.current?.scrollIntoView({ block: 'nearest' });
    }
  }, []);

  // Set when Play had to open fresh copies first.
  const playNext = useRef(false);
  useEffect(() => {
    let left = false;
    void (async () => {
      try {
        await fillTestStore();
      } catch {
        if (left) return;
        setPhase('blocked');
        setPlaying(false);
        return;
      }
      if (left) return;
      setPhase('open');
    })();
    return () => {
      left = true;
    };
  }, [opening]);

  useEffect(() => {
    if (!ready) return;
    let left = false;
    void (async () => {
      await showRows(frames.current).catch(() => undefined);
      if (left || !playNext.current) return;
      playNext.current = false;
      await play();
    })();
    return () => {
      left = true;
    };
  }, [ready, play]);

  function onPlay() {
    setOutcome('');
    if (untouched(frames.current)) return void play();
    // Something was done already: start over with fresh copies.
    playNext.current = true;
    setPlaying(true);
    setPhase('filling');
    setViews(NOTHING_YET);
    setOpening((n) => n + 1);
  }

  const all = ROWS.every((_, i) => asWritten(views, i));
  const status = phase === 'blocked' ? words.blocked : playing && !all ? '' : all ? (bothUndid(views) ? words.doneBoth : words.done) : outcome === 'played' ? words.notDone : outcome;
  return (
    <>
      <main className={styles.page} data-testid="two-tabs-page" data-phase={phase} data-ready={ready}>
        <div className={styles.top}>
          <div className={styles.say}>
            <h1>{words.title}</h1>
            <p>{words.lead}</p>
            <ol className={styles.steps}>
              {words.steps.map((text, i) => (
                <li key={text} aria-current={step === i + 1 ? 'step' : undefined}>
                  {text}
                </li>
              ))}
            </ol>
            <div className={styles.ways}>
              <button type="button" className={styles.play} disabled={!ready || playing} onClick={onPlay} data-testid="two-tabs-play">
                {playing ? words.playing : words.play}
              </button>
              <span>{words.byHand}</span>
              <a className={styles.out} href="/">
                {ui.dossier.out}
              </a>
            </div>
          </div>
          <div className={styles.result}>
            <table className={styles.table} data-testid="two-tabs-table">
              <caption>{words.caption}</caption>
              <thead>
                <tr>
                  {words.head.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row, i) => {
                  const ok = asWritten(views, i);
                  return (
                    <tr key={row.note} data-ok={ok}>
                      <th scope="row">{row.note}</th>
                      <td>
                        <span data-color={row.left}>{row.left}</span>
                      </td>
                      <td>
                        <span data-color={row.right}>{row.right}</span>
                      </td>
                      <td>
                        <span className={styles.after}>
                          {ok && (
                            <span role="img" aria-label={words.matches} className={styles.tick}>
                              <Icon name="check" size={18} />
                            </span>
                          )}
                          {afterText(views, row)}
                        </span>
                        <span className={styles.now}>{nowText(views, i)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p ref={result} className={styles.status} role="status" data-testid="two-tabs-status">
              {status}
            </p>
          </div>
        </div>
        {phase !== 'blocked' && (
          <div className={styles.copies}>
            {SIDES.map((s) => (
              <section key={s} aria-label={words.copies[s]} data-acting={step > 0 && ACTS[step - 1] === s}>
                <h2>{words.copies[s]}</h2>
                {phase === 'open' ? (
                  <iframe
                    key={opening}
                    ref={(el) => {
                      frames.current[s] = el;
                    }}
                    src={copyHome(s)}
                    title={words.copies[s]}
                    onLoad={(e) => watchCopy(e.currentTarget, (view) => setViews((v) => ({ ...v, [s]: view })))}
                    data-testid={`two-tabs-${s}`}
                  />
                ) : (
                  <div className={styles.waiting} />
                )}
              </section>
            ))}
          </div>
        )}
      </main>
      <LabelBar />
    </>
  );
}
