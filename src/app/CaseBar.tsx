// Above the notes of `/?case=<name>`: which hard case this is, what to try, the
// other cases and the way out. Every link here is a plain one, because each case
// has its own storage: the page loads again.
import ui from '../data/ui.json';
import { CASES, caseHome, type HardCase } from './dossier.ts';
import styles from './DossierBar.module.css';

export function CaseBar({ name }: { name: HardCase }) {
  return (
    <aside className={styles.bar} aria-label={ui.cases.title} data-testid="case-bar">
      <div className={styles.say}>
        <h2 className={styles.name}>{ui.cases.names[name]}</h2>
        <p className={styles.text}>
          {ui.cases.text[name]}{' '}
          <a className={styles.out} href="/" data-testid="case-out">
            {ui.dossier.out}
          </a>
        </p>
      </div>
      <nav className={styles.ways} aria-label={ui.cases.title}>
        {CASES.map((c) => (
          <a key={c} className={c === name ? styles.run : styles.two} href={caseHome(c)} aria-current={c === name ? 'page' : undefined}>
            {ui.cases.names[c]}
          </a>
        ))}
      </nav>
    </aside>
  );
}
