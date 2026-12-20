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
import { ReminderChip } from './ReminderChip.tsx';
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
  const onNote = labels.filter((l) => note.labelIds.includes(l.id));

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
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          const k = e.key.toLowerCase();
          // M07 editor shortcuts (shortcuts.json: finish-editing, toggle-checkboxes).
          if (k === 'enter') close();
          else if (e.shiftKey && (e.code === 'Digit8' || k === '*')) toggleChecks();
          else if (k === 'z' && !e.shiftKey) draft.undo();
          else if ((k === 'z' && e.shiftKey) || k === 'y') draft.redo();
          else return;
          e.preventDefault();
        }}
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
        {(onNote.length > 0 || note.reminder) && (
          <div className={styles.chips}>
            {note.reminder && <ReminderChip noteId={note.id} at={note.reminder} className={styles.chip} portal={false} />}
            {onNote.map((l) => (
              <span key={l.id} className={styles.chip} data-testid="editor-label">
                {l.name}
                <IconButton
                  icon="close"
                  label={ui.card.removeLabel.replace('{name}', l.name)}
                  size="small"
                  className={styles.chipRemove}
                  onClick={() => void actions().toggleLabel(note.id, l.id)}
                />
              </span>
            ))}
          </div>
        )}
        <p className={styles.edited} data-testid="edited">
          {editedLabel(note.updatedAt, new Date())}
        </p>
        <div className={shared.toolbar}>
          <div className={shared.tools}>
            <ReminderPicker ids={[note.id]} current={note.reminder} portal={false} />
            <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} portal={false} />
            <IconButton
              icon={note.archived ? 'unarchive' : 'archive'}
              label={note.archived ? ui.card.unarchive : ui.card.archive}
              size="small"
              onClick={thenClose(() => toggleArchive(note))}
            />
            <MoreMenu
              note={note}
              labels={labels}
              onTrash={() => void thenClose(() => trashNote(note))()}
              onCopy={() => void thenClose(async () => void (await actions().copyMany([note.id])))()}
              bodyKind={body.kind}
              onCheckboxes={(kind) => {
                const next = toggledBody(body, kind, newItemId);
                if (next) setBody(next);
              }}
              portal={false}
            />
            <IconButton
              icon="undo"
              label={ui.editor.undo}
              size="small"
              disabled={!draft.canUndo}
              onClick={draft.undo}
              data-testid="editor-undo"
            />
            <IconButton
              icon="redo"
              label={ui.editor.redo}
              size="small"
              disabled={!draft.canRedo}
              onClick={draft.redo}
              data-testid="editor-redo"
            />
          </div>
          <button type="button" className={shared.close} onClick={close} data-testid="editor-close">
            {ui.editor.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
