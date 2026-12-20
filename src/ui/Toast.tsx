// V15 snackbar with Undo (W10). Lives in a polite live region so screen
// readers hear it; it hides itself after rules.toastMs unless focused.
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import rules from '../data/rules.json';
import ui from '../data/ui.json';
import { toastStore } from '../store/toast.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from './IconButton.tsx';
import styles from './Toast.module.css';

export function Toast() {
  const toast = useStore(toastStore, (s) => s.toast);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!toast || held) return;
    const t = setTimeout(() => toastStore.getState().hide(toast.id), rules.toastMs);
    return () => clearTimeout(t);
  }, [toast, held]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div
          key={toast.id}
          className={styles.toast}
          data-testid="toast"
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
        >
          <span className={styles.text}>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className={styles.action}
              data-testid="toast-undo"
              onClick={() => {
                toastStore.getState().hide(toast.id);
                setHeld(false);
                void actions().undo();
              }}
            >
              {ui.toast.undo}
            </button>
          )}
          <IconButton
            icon="close"
            label={ui.toast.close}
            size="small"
            className={styles.close}
            onClick={() => {
              toastStore.getState().hide(toast.id);
              setHeld(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
