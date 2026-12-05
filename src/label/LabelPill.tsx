// Fixed, non-dismissable Clone Hackathon label (PRD K8). Text lives in
// src/data/label.json. It ignores pointer events so it never blocks the clone.
import label from '../data/label.json';
import styles from './LabelPill.module.css';

export function LabelPill() {
  return (
    <aside className={styles.pill} aria-label="About this site" data-testid="label-pill">
      {label.text}
    </aside>
  );
}
