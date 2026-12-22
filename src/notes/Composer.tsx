// V03 composer, closed ("Take a note…") and open. W01: closing it (Close,
// Escape or a click outside) saves the note; an empty draft is discarded.
// "New list" opens it as a checklist (W02). The toolbar works on the draft:
// pin, reminder, colour, labels, checkboxes, undo and redo apply to the note
// that closing creates; Archive creates it straight into the archive. In a
// label view the new note starts with that label (H06).
import { useEffect, useRef, useState } from 'react';
import ui from '../data/ui.json';
import { toggledBody } from '../store/bulk.ts';
import type { Label, NoteBody } from '../store/model.ts';
import { toastStore } from '../store/toast.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { DraftChips, UndoRedo } from './DraftParts.tsx';
import { draftKeys } from './draftKeys.ts';
import { ListEditor } from './ListEditor.tsx';
import { MoreMenu } from './MoreMenu.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import { TextBody } from './TextBody.tsx';
import { useHistory } from './useHistory.ts';
import styles from './Composer.module.css';

type Kind = NoteBody['kind'];

const noLabels: Label[] = [];
const newItemId = () => `item-${crypto.randomUUID()}`;
const inPopover = (target: EventTarget | null) => target instanceof Element && !!target.closest('[data-radix-popper-content-wrapper]');

export function Composer({ viewLabel }: { viewLabel?: string }) {
  const [open, setOpen] = useState<Kind | null>(null);
  if (open) return <OpenComposer kind={open} viewLabel={viewLabel} onClose={() => setOpen(null)} />;
  return (
    <div className={styles.composer} data-testid="composer" data-open="false">
      <button type="button" className={styles.placeholder} onClick={() => setOpen('text')} data-testid="composer-open">
        {ui.composer.placeholder}
      </button>
      <IconButton icon="check_box" label={ui.composer.newList} onClick={() => setOpen('list')} data-testid="composer-new-list" />
      <IconButton icon="brush" label={ui.composer.newDrawing} notBuilt />
      <IconButton icon="image" label={ui.composer.newImage} notBuilt />
    </div>
  );
}

function OpenComposer({ kind, viewLabel, onClose }: { kind: Kind; viewLabel?: string; onClose: () => void }) {
  const draft = useHistory<{ title: string; body: NoteBody }>({
    title: '',
    body: kind === 'list' ? { kind, items: [] } : { kind, text: '' },
  });
  const { title, body } = draft.value;
  const setBody = (b: NoteBody) => draft.set({ title, body: b });
  const [pinned, setPinned] = useState(false);
  const [color, setColor] = useState('default');
  const [reminder, setReminder] = useState<string | null>(null);
  const [labelIds, setLabelIds] = useState<string[]>(viewLabel ? [viewLabel] : []);
  const labels = useNotes((s) => s.snapshot?.labels ?? noLabels);
  const root = useRef<HTMLDivElement>(null);
  const saveRef = useRef<() => void>(() => undefined);

  const create = (archived: boolean) => actions().create({ title, body, pinned, color, reminder, labelIds, archived });
  const save = () => {
    void create(false);
    onClose();
  };
  const archive = () => {
    void create(true).then((id) => id && toastStore.getState().show(ui.toast.archived));
    onClose();
  };
  const toggleLabel = (id: string) => setLabelIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const toggleChecks = () => {
    const next = toggledBody(body, body.kind === 'text' ? 'list' : 'text', newItemId);
    if (next) setBody(next);
  };
  const keys = draftKeys({ finish: save, toggleChecks, undo: draft.undo, redo: draft.redo });

  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    // The toolbar's popovers render outside this element but belong to it.
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node) && !inPopover(e.target)) saveRef.current();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  return (
    <div
      ref={root}
      className={styles.composer}
      style={{ background: `var(--k-note-${color}, var(--k-bg))` }}
      data-testid="composer"
      data-open="true"
      data-kind={body.kind}
      data-color={color}
      onKeyDown={(e) => {
        // Keys typed in a popover bubble here through React; they are not the draft's.
        if (inPopover(e.target)) return;
        // An Escape that closed a popover is already handled (defaultPrevented).
        if (e.key === 'Escape' && !e.defaultPrevented) save();
        else keys(e);
      }}
    >
      <div className={styles.titleRow}>
        <input
          className={styles.title}
          placeholder={ui.composer.title}
          aria-label={ui.composer.title}
          value={title}
          onChange={(e) => draft.set({ title: e.target.value, body })}
        />
        <IconButton
          icon={pinned ? 'keep_off' : 'keep'}
          label={pinned ? ui.card.unpin : ui.composer.pin}
          aria-pressed={pinned}
          onClick={() => setPinned((p) => !p)}
          data-testid="composer-pin"
        />
      </div>
      {body.kind === 'text' ? (
        <TextBody value={body.text} onChange={(text) => setBody({ kind: 'text', text })} className={styles.body} autoFocus />
      ) : (
        <ListEditor items={body.items} onChange={(items) => setBody({ kind: 'list', items })} autoFocus />
      )}
      <DraftChips labels={labels} labelIds={labelIds} onRemoveLabel={toggleLabel} reminder={reminder} onReminder={setReminder} />
      <div className={styles.toolbar}>
        <div className={styles.tools}>
          <ReminderPicker onSet={setReminder} current={reminder} />
          <IconButton icon="person_add" label={ui.composer.collaborator} size="small" notBuilt />
          <ColorPicker value={color} onChange={setColor} />
          <IconButton icon="image" label={ui.composer.addImage} size="small" notBuilt />
          <IconButton icon="archive" label={ui.card.archive} size="small" onClick={archive} data-testid="composer-archive" />
          <MoreMenu labelIds={labelIds} labels={labels} onToggleLabel={toggleLabel} bodyKind={body.kind} onCheckboxes={toggleChecks} />
          <UndoRedo draft={draft} testId="composer" />
        </div>
        <button type="button" className={styles.close} onClick={save} data-testid="composer-close">
          {ui.composer.close}
        </button>
      </div>
    </div>
  );
}
