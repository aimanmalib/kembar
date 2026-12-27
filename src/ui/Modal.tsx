// Native <dialog> shown with showModal(): the browser traps focus, makes the
// page inert, closes on Escape and returns focus to the opener. Radix Dialog is
// not used because its scroll lock injects a <style> element the site's CSP
// (style-src 'self') blocks.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { fitText } from './fitText.ts';
import { flip, type Box } from './motion.ts';
import styles from './Modal.module.css';

type Props = {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  testId?: string;
  /** Name in parts.json of the component this dialog belongs to. */
  part?: string;
  /** M01: where the dialog grows from (the card it opens); null = cross-fade. */
  origin?: () => Box | null;
  /** Lets the owner animate the close before unmounting (see useClosing). */
  dialogRef?: { current: HTMLDialogElement | null };
};

export function Modal({ label, onClose, children, className, testId, part, origin, dialogRef }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const from = useRef(origin);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The dialog unmounts rather than closing, so focus goes back by hand (M08).
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.open) el.showModal();
    // Text fields were laid out while the dialog was hidden: fit them before its size is animated.
    el.querySelectorAll('textarea').forEach(fitText);
    if (dialogRef) dialogRef.current = el;
    if (from.current) flip(el, from.current(), 'open');
    const onCancel = (e: Event) => {
      // A file chooser opened from inside sends its own "cancel", which bubbles up to here.
      if (e.target !== el) return;
      e.preventDefault();
      close.current();
    };
    el.addEventListener('cancel', onCancel);
    return () => {
      el.removeEventListener('cancel', onCancel);
      if (dialogRef) dialogRef.current = null;
      if (el.open) el.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={[styles.dialog, className ?? ''].join(' ')}
      data-part={part}
      data-testid={testId}
      onClick={(e) => {
        // A click on the backdrop lands on the <dialog> itself. The second press of the
        // double click that opened it can land there too, and must not close it again.
        if (e.target === e.currentTarget && e.detail < 2) close.current();
      }}
    >
      {children}
    </dialog>
  );
}
