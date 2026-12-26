// V15 snackbar with Undo (W10). Lives in a polite live region so screen
// readers hear it; it hides itself after rules.toastMs unless focused.
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import rules from '../data/rules.json';
import ui from '../data/ui.json';
import { toastStore, type Toast as ToastData } from '../store/toast.ts';
import { durationMs, reducedMotion } from './motion.ts';
import { walkHistory } from '../store/walkHistory.ts';
import { IconButton } from './IconButton.tsx';
import styles from './Toast.module.css';

export function Toast() {
  const toast = useStore(toastStore, (s) => s.toast);
  const [held, setHeld] = useState(false);
  // M06: keep the last toast on screen while its exit animation runs.
  const [last, setLast] = useState<ToastData | null>(toast);
  if (toast && toast !== last) setLast(toast);
  const leaving = !toast && last !== null;
  const shown = toast ?? last;

  useEffect(() => {
    if (!leaving) return;
    // Fallback for when animationend never fires (hidden tab, no animation).
    const ms = durationMs(reducedMotion() ? '--k-dur-fade' : '--k-dur-toast-out') + 100;
    const t = setTimeout(() => setLast(null), ms);
    return () => clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (!toast || held) return;
    const t = setTimeout(() => toastStore.getState().hide(toast.id), rules.toastMs);
    return () => clearTimeout(t);
  }, [toast, held]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {shown && (
        <div
          key={shown.id}
          className={styles.toast}
          data-part="Toast"
          data-testid="toast"
          data-leaving={leaving || undefined}
          inert={leaving || undefined}
          onAnimationEnd={() => {
            if (leaving) setLast(null);
          }}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
        >
          <span className={styles.text}>{shown.text}</span>
          {shown.undo && (
            <button
              type="button"
              className={styles.action}
              data-testid="toast-undo"
              onClick={() => {
                toastStore.getState().hide(shown.id);
                setHeld(false);
                walkHistory('undo', true);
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
              toastStore.getState().hide(shown.id);
              setHeld(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
