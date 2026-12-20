// C05: placeholder composer and cards while IndexedDB opens.
import ui from '../data/ui.json';
import layout from '../data/layout.json';
import styles from './LoadingSkeleton.module.css';

export function LoadingSkeleton() {
  return (
    <div className={styles.skeleton} data-testid="loading-skeleton" role="status" aria-label={ui.status.loading}>
      <div className={styles.composer} />
      <div className={styles.grid}>
        {layout.skeletonHeights.map((h, i) => (
          <div key={i} className={styles.card} style={{ height: h }} />
        ))}
      </div>
    </div>
  );
}
