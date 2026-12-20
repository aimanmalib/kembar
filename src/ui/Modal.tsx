// Native <dialog> shown with showModal(): the browser traps focus, makes the
// page inert, closes on Escape and returns focus to the opener. Radix Dialog is
// not used because its scroll lock injects a <style> element the site's CSP
// (style-src 'self') blocks.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import styles from './Modal.module.css';

type Props = {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  testId?: string;
};

export function Modal({ label, onClose, children, className, testId }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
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
    const onCancel = (e: Event) => {
      e.preventDefault();
      close.current();
    };
    el.addEventListener('cancel', onCancel);
    return () => {
      el.removeEventListener('cancel', onCancel);
      if (el.open) el.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={[styles.dialog, className ?? ''].join(' ')}
      data-testid={testId}
      onClick={(e) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (e.target === e.currentTarget) close.current();
      }}
    >
      {children}
    </dialog>
  );
}
