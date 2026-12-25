// Shown while storage refuses a change (full quota, closed database): says the
// change is only on screen and offers another try. The editor has its own copy,
// because the page behind an open dialog is inert.
import ui from '../data/ui.json';
import { actions, useNotes } from '../store/useNotes.ts';
import styles from './SaveAlert.module.css';

export function SaveAlert({ place }: { place: 'page' | 'editor' }) {
  const unsaved = useNotes((s) => s.unsaved);
  if (!unsaved) return null;
  return (
    <div className={styles.alert} role="alert" data-part="SaveAlert" data-place={place} data-testid={`save-alert-${place}`}>
      <p className={styles.text}>{ui.status.unsaved}</p>
      <button type="button" className={styles.retry} onClick={() => void actions().retrySave()} data-testid={`save-retry-${place}`}>
        {ui.status.retry}
      </button>
    </div>
  );
}
