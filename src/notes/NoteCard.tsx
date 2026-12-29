// V04 note card: colour, title, clamped body, unchecked list items with a
// "N checked items" line, label and reminder chips. It also holds the pin, the
// action row (CardTools), ticking list items and opening the editor (W03).
// W11: the check in the corner (or a touch hold, NoteGrid) selects the card; while any card is selected,
// clicking a card selects it instead of opening it.
// The card is in two parts, so a card that only moves does not draw its content again (ADR 0062).
import { memo, useCallback, useLayoutEffect, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from '../app/links.tsx';
import { actions } from '../store/useNotes.ts';
import { NoteTools, PinButton } from './CardTools.tsx';
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { reminderOf } from '../store/reminders.ts';
import { labelPath } from './views.ts';
import { Icon } from '../ui/Icon.tsx';
import { usePrefs } from '../store/usePrefs.ts';
import { selection, useSelection } from '../store/selection.ts';
import { NoteImages } from './NoteImages.tsx';
import { CardText, LinkedText } from './NoteLinks.tsx';
import { ReminderChip } from './ReminderChip.tsx';
import { mainRows, shownIndented } from './listItems.ts';
import styles from './NoteCard.module.css';

type Props = {
  note: Note;
  labels: Label[];
  /** Its place in the grid; a card of the list view has none. */
  width?: number;
  x?: number;
  y?: number;
  /** Gets the card's element when it appears; returns what to do when it goes. */
  onElement: (id: string, el: HTMLElement) => () => void;
  /** M08: false = reachable by the arrow keys but not by Tab (roving focus). */
  tabbable?: boolean;
  onFocus: (id: string) => void;
  /** Its content was drawn: its height may be another one. */
  onDrawn: (id: string) => void;
  /** M09: this card is being dragged (it follows the pointer). */
  dragging?: boolean;
  onOpen: (id: string) => void;
  onDeleteForever: (note: Note) => void;
};

/** Clicks on the card's own controls do not open the editor. */
const fromControl = (e: MouseEvent | KeyboardEvent) =>
  e.target instanceof Element && e.target.closest('button, input, a, [role="dialog"]') !== null;

export function checkedLine(n: number): string {
  return n === 1 ? ui.checkedItems.one : ui.checkedItems.many.replace('{n}', String(n));
}

function tick(note: Note, itemId: string) {
  if (note.body.kind !== 'list') return;
  const items = note.body.items.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i));
  void actions().patch(note.id, { body: { kind: 'list', items } });
}

export function NoteCard(props: Props) {
  const { note, labels, width, x, y, onElement, tabbable = true, onFocus, onDrawn, dragging, onOpen, onDeleteForever } = props;
  const inTrash = note.trashedAt !== null;
  const { id } = note;
  const ref = useCallback((el: HTMLElement | null) => (el ? onElement(id, el) : undefined), [onElement, id]);
  const selected = useSelection((s) => s.ids.includes(note.id));
  const selecting = useSelection((s) => s.ids.length > 0);
  return (
    <article
      ref={ref}
      className={styles.card}
      style={{
        ...(width === undefined ? undefined : { position: 'absolute', width, transform: `translate(${x}px, ${y}px)` }),
        background: `var(--k-note-${note.color}, var(--k-note-default))`,
      }}
      data-part="NoteCard"
      data-testid="note-card"
      data-note-id={note.id}
      data-color={note.color}
      aria-label={note.title || undefined}
      data-pinned={note.pinned}
      data-trashed={inTrash}
      data-selected={selected}
      data-dragging={dragging || undefined}
      data-pictured={note.images ? true : undefined}
      tabIndex={inTrash ? undefined : tabbable ? 0 : -1}
      onFocus={(e) => {
        if (e.target === e.currentTarget) onFocus(id);
      }}
      onClick={(e) => {
        // While notes are being selected, a click on a link selects its note too.
        const onLink = e.target instanceof Element && e.target.closest('[data-note-link]') !== null;
        if (selecting && onLink) e.preventDefault();
        else if (fromControl(e)) return;
        if (selecting) selection().toggle(note.id);
        else if (!inTrash) onOpen(note.id);
      }}
      onKeyDown={(e) => {
        if (inTrash || e.key !== 'Enter' || e.target !== e.currentTarget) return;
        if (selecting) selection().toggle(note.id);
        else onOpen(note.id);
      }}
    >
      <Content note={note} labels={labels} selected={selected} onDrawn={onDrawn} onDeleteForever={onDeleteForever} />
    </article>
  );
}

type ContentProps = Pick<Props, 'note' | 'labels' | 'onDrawn' | 'onDeleteForever'> & { selected: boolean };

const Content = memo(function Content({ note, labels, selected, onDrawn, onDeleteForever }: ContentProps) {
  // The grid reads the card's height again: its note, a label's name or a setting may have changed it.
  useLayoutEffect(() => onDrawn(note.id));
  const inTrash = note.trashedAt !== null;
  const reminder = reminderOf(note);
  const onNote = note.labelIds.map((id) => labels.find((l) => l.id === id)).filter((l): l is Label => l !== undefined);
  const { checkedItemsBottom: split } = usePrefs();
  const listItems = note.body.kind === 'list' ? note.body.items : [];
  // With "Move checked items to bottom" off, ticked items show in place and there is no count line.
  const checked = split ? listItems.filter((i) => i.checked).length : 0;
  return (
    <>
      <button
        type="button"
        className={styles.select}
        aria-label={ui.card.select}
        title={ui.card.select}
        aria-pressed={selected}
        onClick={() => selection().toggle(note.id)}
        data-testid="select"
      >
        <Icon name="check_circle" size={20} />
      </button>
      {!inTrash && (
        <div className={styles.pin}>
          <PinButton note={note} size="small" />
        </div>
      )}
      <NoteImages images={note.images} place="card" />
      {note.title && (
        <h3 className={styles.title} dir="auto">
          {note.title}
        </h3>
      )}
      {note.body.kind === 'text' ? (
        note.body.text && <CardText text={note.body.text} className={styles.text} />
      ) : (
        <>
          <ul className={styles.items}>
            {mainRows(listItems, split).map((i) => (
              <li
                key={i.id}
                className={styles.item}
                data-checked={i.checked}
                data-indent={shownIndented(listItems, i, split) || undefined}
                aria-level={shownIndented(listItems, i, split) ? 2 : undefined}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={i.checked}
                  aria-label={`${i.checked ? ui.card.untick : ui.card.tick}: ${i.text}`}
                  className={styles.tick}
                  disabled={inTrash}
                  onClick={() => tick(note, i.id)}
                >
                  <Icon name={i.checked ? 'check_box' : 'check_box_outline_blank'} size={18} />
                </button>
                <span dir="auto">
                  <LinkedText text={i.text} />
                </span>
              </li>
            ))}
          </ul>
          {checked > 0 && <p className={styles.checked}>{checkedLine(checked)}</p>}
        </>
      )}
      {(onNote.length > 0 || reminder) && (
        <div className={styles.chips} data-testid="chips">
          {reminder && (
            <ReminderChip
              reminder={reminder}
              onSet={(next) => void actions().setReminder([note.id], next)}
              className={styles.chip}
              disabled={inTrash}
            />
          )}
          {onNote.map((l) => (
            <span key={l.id} className={`${styles.chip} ${styles.labelChip}`} data-testid="label-chip">
              <Link to={labelPath(l.name)} className={styles.chipLink} tabIndex={inTrash ? -1 : undefined}>
                {l.name}
              </Link>
              {!inTrash && (
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label={ui.card.removeLabel.replace('{name}', l.name)}
                  title={ui.card.removeLabel.replace('{name}', l.name)}
                  onClick={() => void actions().toggleLabel(note.id, l.id)}
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      <NoteTools note={note} labels={labels} onDeleteForever={onDeleteForever} />
    </>
  );
});
