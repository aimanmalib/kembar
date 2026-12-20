// V03 composer, closed ("Take a note…") and open. W01: closing it (Close,
// Escape or a click outside) saves the note; an empty draft is discarded.
// "New list" opens it as a checklist (W02). The pin applies to the new note.
import { useEffect, useRef, useState } from 'react';
import ui from '../data/ui.json';
import type { ListItem } from '../store/model.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import type { IconName } from '../ui/Icon.tsx';
import { ListEditor } from './ListEditor.tsx';
import { TextBody } from './TextBody.tsx';
import styles from './Composer.module.css';

type Kind = 'text' | 'list';

export function Composer() {
  const [open, setOpen] = useState<Kind | null>(null);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [items, setItems] = useState<ListItem[]>([]);
  const [pinned, setPinned] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const saveRef = useRef<() => void>(() => undefined);

  const save = () => {
    const body = open === 'list' ? { kind: 'list' as const, items } : { kind: 'text' as const, text };
    void actions().create({ title, body, pinned });
    setOpen(null);
    setTitle('');
    setText('');
    setItems([]);
    setPinned(false);
  };
  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) saveRef.current();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  if (!open) {
    return (
      <div className={styles.composer} data-testid="composer" data-open="false">
        <button type="button" className={styles.placeholder} onClick={() => setOpen('text')} data-testid="composer-open">
          {ui.composer.placeholder}
        </button>
        <IconButton icon="check_box" label={ui.composer.newList} onClick={() => setOpen('list')} data-testid="composer-new-list" />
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
      data-kind={open}
      onKeyDown={(e) => {
        if (e.key === 'Escape') save();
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
        <IconButton
          icon={pinned ? 'keep_off' : 'keep'}
          label={pinned ? ui.card.unpin : ui.composer.pin}
          aria-pressed={pinned}
          onClick={() => setPinned((p) => !p)}
          data-testid="composer-pin"
        />
      </div>
      {open === 'text' ? (
        <TextBody value={text} onChange={setText} className={styles.body} autoFocus />
      ) : (
        <ListEditor items={items} onChange={setItems} autoFocus />
      )}
      <div className={styles.toolbar}>
        <div className={styles.tools}>
          {ui.composer.tools.map(([icon, label]) => (
            <IconButton key={icon} icon={icon as IconName} label={label as string} size="small" notBuilt />
          ))}
        </div>
        <button type="button" className={styles.close} onClick={save} data-testid="composer-close">
          {ui.composer.close}
        </button>
      </div>
    </div>
  );
}
