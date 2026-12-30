// /about: what this build is, what to try, and the checks a visitor can run.
// The wording is in about.json; the test results in checks.json are written by
// `npm run laporan`. It is not part of the studied product, so the links to it
// stay outside the notes: the settings menu, the shortcut help and the event label.
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { TWO_TABS } from '../app/address.ts';
import { caseHome, DOSSIER_HOME, side } from '../app/dossier.ts';
import type { RunChecks } from '../app/DossierBar.tsx';
import { Link } from '../app/links.tsx';
import about from '../data/about.json';
import checks from '../data/checks.json';
import layout from '../data/layout.json';
import { PartsButton } from '../parts/PartsToggle.tsx';
import { CheckPanel } from './CheckPanel.tsx';
import { countOrNo, fill, pieces, type Values } from './text.ts';
import styles from './AboutPage.module.css';

/** These pages have their own notes, so they load the page again; out of the frame when this is a copy on /two-tabs. */
const APART = side ? { target: '_top' } : {};

const RESULTS: Values = {
  unit: checks.unit,
  e2e: checks.e2e,
  consoleProblems: countOrNo(checks.consoleProblems),
  axeFindings: countOrNo(checks.axeFindings),
  axeViews: checks.axeViews,
};

function Sentence({ text, values = {} }: { text: string; values?: Values }) {
  return pieces(fill(text, values)).map((p, i) =>
    p.kind === 'key' ? (
      <kbd key={i} className={styles.key}>
        {p.text}
      </kbd>
    ) : p.kind === 'link' ? (
      <Link key={i} className={styles.link} to={p.to}>
        {p.text}
      </Link>
    ) : (
      p.text
    ),
  );
}

export function AboutPage() {
  const title = useRef<HTMLHeadingElement>(null);
  const run = (useLocation().state as RunChecks)?.runChecks === true;
  useEffect(() => {
    // Sent here to run the checks: the panel shows itself.
    if (run) return;
    // A new page: start at its top and let a screen reader announce its name.
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [run]);
  return (
    <article className={styles.page} data-part="AboutPage" data-testid="about-page">
      <h1 ref={title} tabIndex={-1} className={styles.title} data-keep-clear>
        {about.title}
      </h1>
      <p>{about.lead}</p>
      <p>
        <a className={styles.link} href={DOSSIER_HOME} {...APART} data-testid="about-dossier">
          {about.dossier}
        </a>
      </p>
      <p>
        <a className={styles.link} href={TWO_TABS} {...APART} data-testid="about-two-tabs">
          {about.twoTabs}
        </a>
      </p>
      <p>
        <a className={styles.link} href={caseHome('slow')} {...APART} data-testid="about-cases">
          {about.cases}
        </a>
      </p>

      <h2>{about.try.heading}</h2>
      <ul className={styles.steps}>
        {about.try.steps.map((step) => (
          <li key={step}>
            <Sentence text={step} values={{ compact: layout.compactMaxWidth }} />
          </li>
        ))}
      </ul>

      <h2>{about.parts.heading}</h2>
      <p>
        <Sentence text={about.parts.text} />
      </p>
      <PartsButton className={styles.toggle} />

      <h2>{about.checks.heading}</h2>
      <CheckPanel start={run} />

      <h2>{about.checked.heading}</h2>
      <p data-testid="about-results">{fill(about.checked.text, RESULTS)}</p>

      <h2>{about.gap.heading}</h2>
      <p>{about.gap.text}</p>

      <h2>{about.links.heading}</h2>
      <ul className={styles.links}>
        {about.links.items.map(({ text, url }) => (
          <li key={url}>
            <a className={styles.link} href={url} target="_blank" rel="noopener noreferrer">
              {text}
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}
