// V04 note card: colour, title, clamped body, unchecked list items with a
// "N checked items" line, label and reminder chips. Opening (V07) is P1e.
import type { CSSProperties, Ref } from 'react';
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { Icon } from '../ui/Icon.tsx';
import styles from './NoteCard.module.css';

type Props = { note: Note; labels: Label[]; style?: CSSProperties; ref?: Ref<HTMLElement> };

export function checkedLine(n: number): string {
  return n === 1 ? ui.checkedItems.one : ui.checkedItems.many.replace('{n}', String(n));
}

function reminderText(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function NoteCard({ note, labels, style, ref }: Props) {
  const names = note.labelIds.map((id) => labels.find((l) => l.id === id)?.name).filter(Boolean) as string[];
  const checked = note.body.kind === 'list' ? note.body.items.filter((i) => i.checked).length : 0;
  return (
    <article
      ref={ref}
      className={styles.card}
      style={{ ...style, background: `var(--k-note-${note.color}, var(--k-note-default))` }}
      data-testid="note-card"
      data-note-id={note.id}
      data-color={note.color}
      aria-label={note.title || undefined}
    >
      {note.title && <h3 className={styles.title}>{note.title}</h3>}
      {note.body.kind === 'text' ? (
        note.body.text && <p className={styles.text}>{note.body.text}</p>
      ) : (
        <>
          <ul className={styles.items}>
            {note.body.items
              .filter((i) => !i.checked)
              .map((i) => (
                <li key={i.id} className={styles.item}>
                  <Icon name="check_box_outline_blank" size={18} />
                  <span>{i.text}</span>
                </li>
              ))}
          </ul>
          {checked > 0 && <p className={styles.checked}>{checkedLine(checked)}</p>}
        </>
      )}
      {(names.length > 0 || note.reminder) && (
        <div className={styles.chips}>
          {note.reminder && (
            <span className={styles.chip}>
              <Icon name="alarm" size={16} />
              {reminderText(note.reminder)}
            </span>
          )}
          {names.map((n) => (
            <span key={n} className={styles.chip}>
              {n}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
