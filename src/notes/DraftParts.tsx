// Pieces the editor and the composer share: the reminder and label chips, and
// the Undo / Redo buttons over the draft's history (W10).
import ui from '../data/ui.json';
import type { Label, Reminder } from '../store/model.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ReminderChip } from './ReminderChip.tsx';
import styles from './Editor.module.css';

type ChipsProps = {
  labels: Label[];
  labelIds: string[];
  onRemoveLabel: (labelId: string) => void;
  reminder: Reminder | null;
  onReminder: (reminder: Reminder | null) => void;
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
};

export function DraftChips({ labels, labelIds, onRemoveLabel, reminder, onReminder, portal }: ChipsProps) {
  const shown = labels.filter((l) => labelIds.includes(l.id));
  if (shown.length === 0 && !reminder) return null;
  return (
    <div className={styles.chips}>
      {reminder && <ReminderChip reminder={reminder} onSet={onReminder} className={styles.chip} portal={portal} />}
      {shown.map((l) => (
        <span key={l.id} className={styles.chip} data-testid="editor-label">
          {l.name}
          <IconButton
            icon="close"
            label={ui.card.removeLabel.replace('{name}', l.name)}
            size="small"
            className={styles.chipRemove}
            onClick={() => onRemoveLabel(l.id)}
          />
        </span>
      ))}
    </div>
  );
}

type UndoRedoProps = { draft: { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void }; testId: string };

export function UndoRedo({ draft, testId }: UndoRedoProps) {
  return (
    <>
      <IconButton
        icon="undo"
        label={ui.editor.undo}
        size="small"
        disabled={!draft.canUndo}
        onClick={draft.undo}
        data-testid={`${testId}-undo`}
      />
      <IconButton
        icon="redo"
        label={ui.editor.redo}
        size="small"
        disabled={!draft.canRedo}
        onClick={draft.redo}
        data-testid={`${testId}-redo`}
      />
    </>
  );
}
