// Card actions (W12 remind me, W04 pin, W05 colour, W08 archive, W09 trash / restore /
// delete forever). Shown on hover or keyboard focus; the editor dialog offers
// the same actions, so phones (no hover) lose nothing.
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { reminderOf } from '../store/reminders.ts';
import { toastStore } from '../store/toast.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { MoreMenu } from './MoreMenu.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import styles from './NoteCard.module.css';

export function PinButton({ note, size = 'normal' }: { note: Note; size?: 'normal' | 'small' }) {
  return (
    <IconButton
      icon={note.pinned ? 'keep_off' : 'keep'}
      label={note.pinned ? ui.card.unpin : ui.card.pin}
      aria-pressed={note.pinned}
      size={size}
      onClick={() => void actions().patch(note.id, { pinned: !note.pinned })}
      data-testid="pin"
    />
  );
}

const toast = (text: string) => toastStore.getState().show(text);

/** Archive or unarchive, with an Undo snackbar (W08, W10). */
export function toggleArchive(note: Note): Promise<void> {
  toast(note.archived ? ui.toast.unarchived : ui.toast.archived);
  return actions().patch(note.id, { archived: !note.archived, pinned: false });
}

export function trashNote(note: Note): Promise<void> {
  toast(ui.toast.trashed);
  return actions().trash(note.id);
}

type ToolsProps = {
  note: Note;
  labels: Label[];
  onDeleteForever: (note: Note) => void;
};

export function NoteTools({ note, labels, onDeleteForever }: ToolsProps) {
  if (note.trashedAt !== null) {
    return (
      <div className={styles.tools} data-testid="card-tools">
        <IconButton icon="delete_forever" label={ui.card.deleteForever} size="small" onClick={() => onDeleteForever(note)} />
        <IconButton
          icon="restore_from_trash"
          label={ui.card.restore}
          size="small"
          onClick={() => {
            toast(ui.toast.restored);
            void actions().restore(note.id);
          }}
        />
      </div>
    );
  }
  return (
    <div className={styles.tools} data-testid="card-tools">
      <ReminderPicker onSet={(next) => void actions().setReminder([note.id], next)} current={reminderOf(note)} />
      <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} />
      <IconButton
        icon={note.archived ? 'unarchive' : 'archive'}
        label={note.archived ? ui.card.unarchive : ui.card.archive}
        size="small"
        onClick={() => void toggleArchive(note)}
      />
      <IconButton icon="delete" label={ui.card.trash} size="small" onClick={() => void trashNote(note)} />
      <MoreMenu
        labelIds={note.labelIds}
        labels={labels}
        onToggleLabel={(id) => void actions().toggleLabel(note.id, id)}
        onTrash={() => void trashNote(note)}
        onCopy={() => void actions().copyMany([note.id])}
        bodyKind={note.body.kind}
        onCheckboxes={(kind) => void actions().setBodyKind(note.id, kind)}
      />
    </div>
  );
}
