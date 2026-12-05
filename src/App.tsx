// Rehearsal shell (P0f): wordmark header, settings menu with "Reset demo" (K9),
// the seeded notes loaded from IndexedDB, and the fixed K8 label. The Keep
// surfaces (grid, drawer, composer) replace the empty <main> from P1b on.
import { useEffect, useState } from 'react';
import label from './data/label.json';
import { useNotes } from './store/useNotes.ts';
import { withLabel } from './app/title.ts';
import { LabelPill } from './label/LabelPill.tsx';
import { SettingsMenu } from './app/SettingsMenu.tsx';
import styles from './app/Shell.module.css';

export default function App() {
  const { snapshot, status, reset } = useNotes();
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    document.title = withLabel(label.appName, label.titleSuffix);
  }, []);

  async function onReset() {
    setResetting(true);
    try {
      await reset();
    } finally {
      setResetting(false);
    }
  }

  return (
    <>
      <header className={styles.header}>
        <span className={styles.wordmark}>{label.appName}</span>
        <SettingsMenu onResetDemo={onReset} busy={resetting} />
      </header>
      <main
        id="app"
        className={styles.main}
        data-testid="app-shell"
        data-status={status}
        data-note-count={snapshot?.notes.length ?? 0}
        data-label-count={snapshot?.labels.length ?? 0}
        aria-busy={status === 'loading'}
      />
      <LabelPill />
    </>
  );
}
