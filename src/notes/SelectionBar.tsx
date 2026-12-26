// W11 selection bar: replaces the header while notes are selected. One action
// applies to every selected note as one operation (one Undo step). Escape or
// the cross clears the selection; changing view clears it too (App).
import * as Popover from '@radix-ui/react-popover';
import { useEffect, useState } from 'react';
import ui from '../data/ui.json';
import { aboveLabel } from '../label/labelHeight.ts';
import { labelState } from '../store/bulk.ts';
import type { Label, Note } from '../store/model.ts';
import { reminderOf } from '../store/reminders.ts';
import { selection, useSelection } from '../store/selection.ts';
import { toastStore } from '../store/toast.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { LabelPicker } from './LabelPicker.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import picker from './Picker.module.css';
import styles from './SelectionBar.module.css';

const noLabels: Label[] = [];

const count = (tpl: string, n: number) => tpl.replace('{n}', String(n));

/** Toast text for one or many notes: "Note archived" / "3 notes archived". */
const toastFor = (n: number, one: string, many: string) => toastStore.getState().show(n === 1 ? one : count(many, n));

/** The one value every note shares, or '' when they differ. */
function common<T>(notes: Note[], pick: (n: Note) => T): T | '' {
  const first = notes[0] ? pick(notes[0]) : '';
  return notes.every((n) => pick(n) === first) ? first : '';
}

export function SelectionBar() {
  const ids = useSelection((s) => s.ids);
  const all = useNotes((s) => s.snapshot?.notes);
  const notes = ids.map((id) => all?.find((n) => n.id === id)).filter((n): n is Note => n !== undefined);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!ids.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open], [data-radix-popper-content-wrapper]')) selection().clear();
    };
    // Capture runs before a popover's own Escape handler removes it, so an
    // Escape that closes a popover or dialog keeps the selection.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [ids.length]);

  if (notes.length === 0) return null;
  const n = notes.length;
  const done = (act: () => Promise<unknown>) => () => {
    void act();
    selection().clear();
  };
  const inTrash = notes.every((x) => x.trashedAt !== null);
  const archived = notes.every((x) => x.archived);
  const unpin = notes.every((x) => x.pinned);
  const reminder = common(notes, (x) => JSON.stringify(reminderOf(x))) ? reminderOf(notes[0]!) : null;

  return (
    <div className={styles.bar} role="toolbar" aria-label={ui.selection.toolbar} data-part="SelectionBar" data-testid="selection-bar">
      <IconButton icon="close" label={ui.selection.clear} onClick={() => selection().clear()} data-testid="selection-clear" />
      <p className={styles.count} aria-live="polite">
        <span className={styles.number} aria-hidden="true" data-testid="selection-number">
          {n}
        </span>
        <span className={styles.full} data-testid="selection-count">
          {count(ui.selection.count, n)}
        </span>
      </p>
      <div className={styles.tools}>
        {inTrash ? (
          <>
            <IconButton
              icon="restore_from_trash"
              label={ui.selection.restore}
              onClick={done(async () => {
                toastFor(n, ui.toast.restored, ui.toast.restoredMany);
                await actions().patchMany(ids, { trashedAt: null });
              })}
              data-testid="selection-restore"
            />
            <IconButton
              icon="delete_forever"
              label={ui.selection.deleteForever}
              onClick={() => setConfirm(true)}
              data-testid="selection-delete-forever"
            />
          </>
        ) : (
          <>
            <IconButton
              icon={unpin ? 'keep_off' : 'keep'}
              label={unpin ? ui.selection.unpin : ui.selection.pin}
              onClick={() => void actions().togglePinMany(ids)}
              data-testid="selection-pin"
            />
            <ReminderPicker onSet={(next) => void actions().setReminder(ids, next)} current={reminder} size="normal" />
            <ColorPicker
              value={common(notes, (x) => x.color)}
              onChange={(color) => void actions().patchMany(ids, { color })}
              size="normal"
            />
            <IconButton
              icon={archived ? 'unarchive' : 'archive'}
              label={archived ? ui.selection.unarchive : ui.selection.archive}
              onClick={done(async () => {
                if (archived) toastFor(n, ui.toast.unarchived, ui.toast.unarchivedMany);
                else toastFor(n, ui.toast.archived, ui.toast.archivedMany);
                await actions().patchMany(ids, { archived: !archived, pinned: false });
              })}
              data-testid="selection-archive"
            />
            <SelectionMore
              notes={notes}
              onTrash={done(async () => {
                toastFor(n, ui.toast.trashed, ui.toast.trashedMany);
                await actions().trashMany(ids);
              })}
              onCopy={done(() => actions().copyMany(ids))}
            />
          </>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          message={n === 1 ? ui.trash.confirmDelete : count(ui.selection.confirmDelete, n)}
          confirm={ui.trash.okDelete}
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            done(() => actions().deleteForever(notes.map((note) => note.id)))();
          }}
        />
      )}
    </div>
  );
}

function SelectionMore({ notes, onTrash, onCopy }: { notes: Note[]; onTrash: () => void; onCopy: () => void }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'labels'>('menu');
  const labels = useNotes((s) => s.snapshot?.labels ?? noLabels);
  const ids = notes.map((n) => n.id);
  const item = (text: string, act: () => void, testId: string) => (
    <li>
      <button
        type="button"
        className={picker.item}
        data-testid={testId}
        onClick={() => {
          setOpen(false);
          act();
        }}
      >
        {text}
      </button>
    </li>
  );
  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPage('menu');
      }}
    >
      <Popover.Trigger asChild>
        <IconButton icon="more_vert" label={ui.card.more} data-testid="selection-more" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={picker.panel}
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={aboveLabel()}
          aria-label={ui.card.more}
          data-testid="selection-more-panel"
        >
          {page === 'labels' ? (
            <LabelPicker
              labels={labels}
              state={(id) => labelState(notes, id)}
              onToggle={(id) => void actions().toggleLabelMany(ids, id)}
            />
          ) : (
            <ul className={picker.menu}>
              {item(ui.selection.trash, onTrash, 'selection-trash')}
              <li>
                <button type="button" className={picker.item} onClick={() => setPage('labels')} data-testid="selection-labels">
                  {notes.some((n) => n.labelIds.length) ? ui.card.changeLabels : ui.card.addLabel}
                </button>
              </li>
              {item(ui.selection.copy, onCopy, 'selection-copy')}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
