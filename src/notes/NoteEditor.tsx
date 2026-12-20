// W03 editor dialog: title and body (text or checklist) are edited as a draft
// and saved when the dialog closes, which also moves the "Edited" time. Pin,
// colour, archive and delete act at once, as on the card.
import { useState } from 'react';
import ui from '../data/ui.json';
import type { Note, NoteBody } from '../store/model.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { Modal } from '../ui/Modal.tsx';
import { PinButton } from './CardTools.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { editedLabel } from './edited.ts';
import { ListEditor } from './ListEditor.tsx';
import { TextBody } from './TextBody.tsx';
import shared from './Composer.module.css';
import styles from './Editor.module.css';

type Props = { id: string; onClose: () => void };

export function NoteEditor({ id, onClose }: Props) {
  const note = useNotes((s) => s.snapshot?.notes.find((n) => n.id === id));
  if (!note) return null;
  return <EditorBody key={id} note={note} onClose={onClose} />;
}

function EditorBody({ note, onClose }: { note: Note; onClose: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState<NoteBody>(note.body);

  const save = () => actions().patch(note.id, { title, body });
  const close = () => {
    void save();
    onClose();
  };
  const thenClose = (act: () => Promise<void>) => async () => {
    await save();
    onClose();
    await act();
  };

  return (
    <Modal label={ui.editor.dialog} onClose={close} className={styles.editor} testId="note-editor">
      <div className={styles.sheet} data-color={note.color} style={{ background: `var(--k-note-${note.color}, var(--k-bg))` }}>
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
          <TextBody value={body.text} onChange={(text) => setBody({ kind: 'text', text })} className={`${shared.body} ${styles.body}`} autoFocus />
        ) : (
          <ListEditor items={body.items} onChange={(items) => setBody({ kind: 'list', items })} />
        )}
        <p className={styles.edited} data-testid="edited">
          {editedLabel(note.updatedAt, new Date())}
        </p>
        <div className={shared.toolbar}>
          <div className={shared.tools}>
            <ColorPicker value={note.color} onChange={(color) => void actions().patch(note.id, { color })} portal={false} />
            <IconButton
              icon={note.archived ? 'unarchive' : 'archive'}
              label={note.archived ? ui.card.unarchive : ui.card.archive}
              size="small"
              onClick={thenClose(() => actions().patch(note.id, { archived: !note.archived, pinned: false }))}
            />
            <IconButton icon="delete" label={ui.card.trash} size="small" onClick={thenClose(() => actions().trash(note.id))} />
          </div>
          <button type="button" className={shared.close} onClick={close} data-testid="editor-close">
            {ui.editor.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
