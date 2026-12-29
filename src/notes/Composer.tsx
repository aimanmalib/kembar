// V03 composer, closed ("Take a note…") and open. W01: closing it (Close,
// Escape or a click outside) saves the note; an empty draft is discarded. What
// is typed is already stored before that (useDraftSaving), without a card.
// "New list" opens it as a checklist (W02). The toolbar works on the draft:
// pin, reminder, colour, labels, checkboxes, undo and redo apply to the note
// that closing creates; Archive creates it straight into the archive. In a
// label view the new note starts with that label (H06). "New note with image"
// asks for the picture first, then opens the composer with it (H11).
import { useEffect, useMemo, useRef, useState } from 'react';
import imageRules from '../data/images.json';
import ui from '../data/ui.json';
import { toggledBody } from '../store/bulk.ts';
import { withImages, withoutImage } from '../store/images.ts';
import { composeSession } from '../store/drafts.ts';
import type { Label, NoteBody, NoteImage, Reminder } from '../store/model.ts';
import { toastStore } from '../store/toast.ts';
import { actions, useNotes } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { DraftChips, UndoRedo } from './DraftParts.tsx';
import { draftKeys } from './draftKeys.ts';
import { ListEditor } from './ListEditor.tsx';
import { MoreMenu } from './MoreMenu.tsx';
import { NoteImages } from './NoteImages.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import { TextBody } from './TextBody.tsx';
import { useDraftSaving } from './useDraftSaving.ts';
import { useHistory } from './useHistory.ts';
import { useImagePicker } from './useImagePicker.tsx';
import styles from './Composer.module.css';

type Kind = NoteBody['kind'];
type Start = { kind: Kind; images?: NoteImage[] };

const noLabels: Label[] = [];
const newItemId = () => `item-${crypto.randomUUID()}`;
const inPopover = (target: EventTarget | null) => target instanceof Element && !!target.closest('[data-radix-popper-content-wrapper]');

export function Composer({ viewLabel }: { viewLabel?: string }) {
  const [open, setOpen] = useState<Start | null>(null);
  const picker = useImagePicker(0, (images) => setOpen({ kind: 'text', images }));
  if (open) return <OpenComposer start={open} viewLabel={viewLabel} onClose={() => setOpen(null)} />;
  return (
    <div className={styles.composer} data-part="Composer" data-testid="composer" data-open="false">
      <button type="button" className={styles.placeholder} onClick={() => setOpen({ kind: 'text' })} data-testid="composer-open">
        {ui.composer.placeholder}
      </button>
      <IconButton icon="check_box" label={ui.composer.newList} onClick={() => setOpen({ kind: 'list' })} data-testid="composer-new-list" />
      <IconButton icon="brush" label={ui.composer.newDrawing} notBuilt />
      <IconButton icon="image" label={ui.composer.newImage} onClick={picker.open} data-testid="composer-new-image" />
      {picker.input}
    </div>
  );
}

function OpenComposer({ start, viewLabel, onClose }: { start: Start; viewLabel?: string; onClose: () => void }) {
  const draft = useHistory<{ title: string; body: NoteBody; images: NoteImage[] | undefined }>({
    title: '',
    body: start.kind === 'list' ? { kind: 'list', items: [] } : { kind: 'text', text: '' },
    images: start.images,
  });
  const { title, body, images } = draft.value;
  const setBody = (b: NoteBody) => draft.set({ ...draft.value, body: b });
  const add = (more: NoteImage[]) => withImages(images, more, imageRules.maxPerNote);
  const picker = useImagePicker(images?.length ?? 0, (more) => draft.setStep({ ...draft.value, images: add(more) }));
  const [pinned, setPinned] = useState(false);
  const [color, setColor] = useState('default');
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [labelIds, setLabelIds] = useState<string[]>(viewLabel ? [viewLabel] : []);
  const labels = useNotes((s) => s.snapshot?.labels ?? noLabels);
  const root = useRef<HTMLDivElement>(null);
  const saveRef = useRef<() => void>(() => undefined);

  const whole = useMemo(() => ({ title, body, images, pinned, color, reminder, labelIds }), [title, body, images, pinned, color, reminder, labelIds]);
  const lastSave = useDraftSaving(whole, () => composeSession(actions));
  const create = async (archived: boolean) => {
    const session = lastSave();
    const late = picker.late();
    return session.finish(late ? { ...whole, images: add(await late) } : whole, archived);
  };
  const save = () => {
    void create(false);
    onClose();
  };
  const archive = () => {
    void create(true).then((kept) => kept && toastStore.getState().show(ui.toast.archived));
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
      data-part="Composer"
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
      <NoteImages images={images} place="draft" onRemove={(id) => draft.setStep({ ...draft.value, images: withoutImage(images, id) })} />
      <div className={styles.titleRow}>
        <input
          className={styles.title}
          dir="auto"
          placeholder={ui.composer.title}
          aria-label={ui.composer.title}
          value={title}
          onChange={(e) => draft.set({ ...draft.value, title: e.target.value })}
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
          <IconButton icon="image" label={ui.composer.addImage} size="small" onClick={picker.open} data-testid="composer-add-image" />
          {picker.input}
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
