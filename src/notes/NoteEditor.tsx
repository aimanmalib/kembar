// W03 editor dialog: title and body (text or checklist) are edited as a draft,
// stored while typing (useDraftSaving), which also moves the "Edited" time. All
// edits until the dialog closes are one Undo step on the page. Pin,
// colour, archive and delete act at once, as on the card. W10: Undo and Redo
// (buttons, Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y) step through the draft's history.
import { useEffect } from 'react';
import imageRules from '../data/images.json';
import ui from '../data/ui.json';
import { withImages, withoutImage } from '../store/images.ts';
import { editSession, type Content } from '../store/drafts.ts';
import type { Note, NoteBody, NoteImage, Reminder } from '../store/model.ts';
import { reminderOf } from '../store/reminders.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { Modal } from '../ui/Modal.tsx';
import { SaveAlert } from '../ui/SaveAlert.tsx';
import { cardBox, useClosing } from '../ui/useClosing.ts';
import { PinButton } from './CardTools.tsx';
import { archiveNotes, trashNotes } from './noteActions.ts';
import { MoreMenu } from './MoreMenu.tsx';
import { NoteImages } from './NoteImages.tsx';
import { EditorLinks } from './NoteLinks.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import { DraftChips, UndoRedo } from './DraftParts.tsx';
import { draftKeys } from './draftKeys.ts';
import { toggledBody } from '../store/bulk.ts';
import { useDraftSaving } from './useDraftSaving.ts';
import { useHistory } from './useHistory.ts';
import { useImagePicker } from './useImagePicker.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { editedLabel } from './edited.ts';
import { ListEditor } from './ListEditor.tsx';
import { TextBody } from './TextBody.tsx';
import shared from './Composer.module.css';
import styles from './Editor.module.css';

type Props = {
  id: string;
  /** Back took the note out of the address: save and close, as the Close button does. */
  leaving: boolean;
  onClose: () => void;
};

const newItemId = () => `item-${crypto.randomUUID()}`;

export function NoteEditor({ id, leaving, onClose }: Props) {
  const note = useNotes((s) => s.snapshot?.notes.find((n) => n.id === id));
  if (!note) return null;
  return <EditorBody key={id} note={note} leaving={leaving} onClose={onClose} />;
}

function EditorBody({ note, leaving, onClose }: Omit<Props, 'id'> & { note: Note }) {
  const draft = useHistory<Content>({
    title: note.title,
    body: note.body,
    images: note.images,
  });
  const { title, body, images } = draft.value;
  const setTitle = (t: string) => draft.set({ ...draft.value, title: t });
  const setBody = (b: NoteBody) => draft.set({ ...draft.value, body: b });
  const add = (more: NoteImage[]) => withImages(images, more, imageRules.maxPerNote);
  const picker = useImagePicker(images?.length ?? 0, (more) => draft.setStep({ ...draft.value, images: add(more) }));
  const labels = useNotes((s) => s.snapshot?.labels ?? []);
  const toggleLabel = (labelId: string) => void actions().toggleLabel(note.id, labelId);
  const setReminder = (next: Reminder | null) => void actions().setReminder([note.id], next);

  const origin = cardBox(note.id);
  const { dialogRef, close: shut } = useClosing(origin, onClose);
  const lastSave = useDraftSaving(draft.value, () => editSession(actions, note));
  const save = async () => {
    const session = lastSave();
    const late = picker.late();
    await session.finish({ title, body, images: late ? add(await late) : images });
  };
  const close = () => {
    void save();
    shut();
  };
  useEffect(() => {
    if (leaving) close();
  }, [leaving]);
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
    <Modal label={ui.editor.dialog} onClose={close} className={styles.editor} part="NoteEditor" testId="note-editor" origin={origin} dialogRef={dialogRef}>
      <div
        onKeyDown={draftKeys({ finish: close, toggleChecks, undo: draft.undo, redo: draft.redo })}
        className={styles.sheet}
        data-color={note.color}
        style={{ background: note.color === 'default' ? 'var(--k-bg)' : `var(--k-note-${note.color})` }}
      >
        <NoteImages images={images} place="draft" onRemove={(x) => draft.setStep({ ...draft.value, images: withoutImage(images, x) })} />
        <div className={shared.titleRow}>
          <input
            className={`${shared.title} ${styles.title}`}
            dir="auto"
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
        <EditorLinks body={body} />
        <DraftChips
          labels={labels}
          labelIds={note.labelIds}
          onRemoveLabel={toggleLabel}
          reminder={reminderOf(note)}
          onReminder={setReminder}
          portal={false}
        />
        <p className={styles.edited} data-testid="edited">
          {editedLabel(note.updatedAt, new Date())}
        </p>
        <SaveAlert place="editor" />
        <div className={`${shared.toolbar} ${styles.toolbar}`}>
          <div className={shared.tools}>
            <ReminderPicker onSet={setReminder} current={reminderOf(note)} portal={false} />
            <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} portal={false} />
            <IconButton icon="image" label={ui.composer.addImage} size="small" onClick={picker.open} data-testid="editor-add-image" />
            {picker.input}
            <IconButton
              icon={note.archived ? 'unarchive' : 'archive'}
              label={note.archived ? ui.card.unarchive : ui.card.archive}
              size="small"
              onClick={thenClose(() => archiveNotes([note]))}
            />
            <MoreMenu
              labelIds={note.labelIds}
              labels={labels}
              onToggleLabel={toggleLabel}
              onTrash={() => void thenClose(() => trashNotes([note]))()}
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
