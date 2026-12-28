// Above the notes of `/?dossier`: what this is, two things to press, and the way
// out. The way out is a plain link: the demo notes live in another store, so
// the page loads again. So is the one to /two-tabs.
import ui from '../data/ui.json';
import { ABOUT, TWO_TABS } from './address.ts';
import { Link } from './links.tsx';
import styles from './DossierBar.module.css';

/** Kept with the history step to /about: start the checks on arrival. */
export type RunChecks = { runChecks?: boolean } | null;

export function DossierBar() {
  return (
    <aside className={styles.bar} aria-label={ui.dossier.title} data-testid="dossier-bar">
      <div className={styles.say}>
        <h2 className={styles.name}>{ui.dossier.lead}</h2>
        <p className={styles.text}>
          {ui.dossier.text}{' '}
          <a className={styles.out} href="/" data-testid="dossier-out">
            {ui.dossier.out}
          </a>
        </p>
      </div>
      <div className={styles.ways}>
        <Link className={styles.run} to={ABOUT} state={{ runChecks: true } satisfies RunChecks} data-testid="dossier-run">
          {ui.dossier.run}
        </Link>
        <a className={styles.two} href={TWO_TABS} data-testid="dossier-two-tabs">
          {ui.twoTabs.name}
        </a>
      </div>
    </aside>
  );
}
