// Card actions (W04 pin, W05 colour, W08 archive, W09 trash / restore /
// delete forever). Shown on hover or keyboard focus; the editor dialog offers
// the same actions, so phones (no hover) lose nothing.
import ui from '../data/ui.json';
import type { Note } from '../store/model.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ColorPicker } from './ColorPicker.tsx';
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

type ToolsProps = { note: Note; onDeleteForever: (note: Note) => void };

export function NoteTools({ note, onDeleteForever }: ToolsProps) {
  if (note.trashedAt !== null) {
    return (
      <div className={styles.tools} data-testid="card-tools">
        <IconButton icon="delete_forever" label={ui.card.deleteForever} size="small" onClick={() => onDeleteForever(note)} />
        <IconButton icon="restore_from_trash" label={ui.card.restore} size="small" onClick={() => void actions().restore(note.id)} />
      </div>
    );
  }
  return (
    <div className={styles.tools} data-testid="card-tools">
      <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} />
      <IconButton
        icon={note.archived ? 'unarchive' : 'archive'}
        label={note.archived ? ui.card.unarchive : ui.card.archive}
        size="small"
        onClick={() => void actions().patch(note.id, { archived: !note.archived, pinned: false })}
      />
      <IconButton icon="delete" label={ui.card.trash} size="small" onClick={() => void actions().trash(note.id)} />
    </div>
  );
}
