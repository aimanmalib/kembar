// V03 composer, closed ("Take a note…") and open (title, body, toolbar,
// Close). Saving a note (W01) arrives with the store in P1c; until then the
// draft stays in the composer and its tools are marked "Not in this build".
import { useEffect, useRef, useState } from 'react';
import ui from '../data/ui.json';
import { IconButton } from '../ui/IconButton.tsx';
import type { IconName } from '../ui/Icon.tsx';
import styles from './Composer.module.css';

export function Composer() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) bodyRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  if (!open) {
    return (
      <div className={styles.composer} data-testid="composer" data-open="false">
        <button type="button" className={styles.placeholder} onClick={() => setOpen(true)} data-testid="composer-open">
          {body || title || ui.composer.placeholder}
        </button>
        <IconButton icon="check_box" label={ui.composer.newList} notBuilt />
        <IconButton icon="brush" label={ui.composer.newDrawing} notBuilt />
        <IconButton icon="image" label={ui.composer.newImage} notBuilt />
      </div>
    );
  }

  return (
    <div
      ref={root}
      className={styles.composer}
      data-testid="composer"
      data-open="true"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      <div className={styles.titleRow}>
        <input
          className={styles.title}
          placeholder={ui.composer.title}
          aria-label={ui.composer.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <IconButton icon="keep" label={ui.composer.pin} notBuilt />
      </div>
      <textarea
        ref={bodyRef}
        className={styles.body}
        placeholder={ui.composer.placeholder}
        aria-label={ui.composer.placeholder}
        rows={1}
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          e.target.style.height = 'auto';
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
      />
      <div className={styles.toolbar}>
        <div className={styles.tools}>
          {ui.composer.tools.map(([icon, label]) => (
            <IconButton key={icon} icon={icon as IconName} label={label as string} size="small" notBuilt />
          ))}
        </div>
        <button type="button" className={styles.close} onClick={() => setOpen(false)} data-testid="composer-close">
          {ui.composer.close}
        </button>
      </div>
    </div>
  );
}
