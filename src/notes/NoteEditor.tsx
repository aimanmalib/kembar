// W03 editor dialog: title and body (text or checklist) are edited as a draft
// and saved when the dialog closes, which also moves the "Edited" time. Pin,
// colour, archive and delete act at once, as on the card. W10: Undo and Redo
// (buttons, Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y) step through the draft's history.
import ui from '../data/ui.json';
import type { Note, NoteBody } from '../store/model.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { Modal } from '../ui/Modal.tsx';
import { cardBox, useClosing } from '../ui/useClosing.ts';
import { PinButton, toggleArchive, trashNote } from './CardTools.tsx';
import { MoreMenu } from './MoreMenu.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import { DraftChips, UndoRedo } from './DraftParts.tsx';
import { draftKeys } from './draftKeys.ts';
import { toggledBody } from '../store/bulk.ts';
import { useHistory } from './useHistory.ts';
import { ColorPicker } from './ColorPicker.tsx';
import { editedLabel } from './edited.ts';
import { ListEditor } from './ListEditor.tsx';
import { TextBody } from './TextBody.tsx';
import shared from './Composer.module.css';
import styles from './Editor.module.css';

type Props = { id: string; onClose: () => void };

const newItemId = () => `item-${crypto.randomUUID()}`;

export function NoteEditor({ id, onClose }: Props) {
  const note = useNotes((s) => s.snapshot?.notes.find((n) => n.id === id));
  if (!note) return null;
  return <EditorBody key={id} note={note} onClose={onClose} />;
}

function EditorBody({ note, onClose }: { note: Note; onClose: () => void }) {
  const draft = useHistory<{ title: string; body: NoteBody }>({
    title: note.title,
    body: note.body,
  });
  const { title, body } = draft.value;
  const setTitle = (t: string) => draft.set({ title: t, body });
  const setBody = (b: NoteBody) => draft.set({ title, body: b });
  const labels = useNotes((s) => s.snapshot?.labels ?? []);
  const toggleLabel = (labelId: string) => void actions().toggleLabel(note.id, labelId);
  const setReminder = (at: string | null) => void actions().setReminder([note.id], at);

  const origin = cardBox(note.id);
  const { dialogRef, close: shut } = useClosing(origin, onClose);
  const save = () => actions().patch(note.id, { title, body });
  const close = () => {
    void save();
    shut();
  };
  const thenClose = (act: () => Promise<void>) => async () => {
    await save();
    shut();
    await act();
  };
  const toggleChecks = () => {
    const next = toggledBody(body, body.kind === 'text' ? 'list' : 'text', newItemId);
    if (next) setBody(next);
  };

  return (
    <Modal label={ui.editor.dialog} onClose={close} className={styles.editor} testId="note-editor" origin={origin} dialogRef={dialogRef}>
      <div
        onKeyDown={draftKeys({ finish: close, toggleChecks, undo: draft.undo, redo: draft.redo })}
        className={styles.sheet}
        data-color={note.color}
        style={{ background: `var(--k-note-${note.color}, var(--k-bg))` }}
      >
        <div className={shared.titleRow}>
          <input
            className={`${shared.title} ${styles.title}`}
            value={title}
            placeholder={ui.composer.title}
            aria-label={ui.composer.title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <PinButton note={note} />
        </div>
        {body.kind === 'text' ? (
          <TextBody
            value={body.text}
            onChange={(text) => setBody({ kind: 'text', text })}
            className={`${shared.body} ${styles.body}`}
            autoFocus
          />
        ) : (
          <ListEditor items={body.items} onChange={(items) => setBody({ kind: 'list', items })} />
        )}
        <DraftChips
          labels={labels}
          labelIds={note.labelIds}
          onRemoveLabel={toggleLabel}
          reminder={note.reminder}
          onReminder={setReminder}
          portal={false}
        />
        <p className={styles.edited} data-testid="edited">
          {editedLabel(note.updatedAt, new Date())}
        </p>
        <div className={shared.toolbar}>
          <div className={shared.tools}>
            <ReminderPicker onSet={setReminder} current={note.reminder} portal={false} />
            <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} portal={false} />
            <IconButton
              icon={note.archived ? 'unarchive' : 'archive'}
              label={note.archived ? ui.card.unarchive : ui.card.archive}
              size="small"
              onClick={thenClose(() => toggleArchive(note))}
            />
            <MoreMenu
              labelIds={note.labelIds}
              labels={labels}
              onToggleLabel={toggleLabel}
              onTrash={() => void thenClose(() => trashNote(note))()}
              onCopy={() => void thenClose(async () => void (await actions().copyMany([note.id])))()}
              bodyKind={body.kind}
              onCheckboxes={toggleChecks}
              portal={false}
            />
            <UndoRedo draft={draft} testId="editor" />
          </div>
          <button type="button" className={shared.close} onClick={close} data-testid="editor-close">
            {ui.editor.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
