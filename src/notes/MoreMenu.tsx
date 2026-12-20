// The card and editor "More" menu: Delete note, Add/Change labels (W06), Make
// a copy and Show/Hide checkboxes (W15); drawing is listed but not in this
// build (K19). Picking "Add label" swaps the menu for the label picker in the
// same popover. The editor passes its own copy and checkbox handlers, because
// its title and body are an unsaved draft.
import * as Popover from '@radix-ui/react-popover';
import { useState } from 'react';
import ui from '../data/ui.json';
import type { Label, Note, NoteBody } from '../store/model.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { LabelPicker } from './LabelPicker.tsx';
import styles from './Picker.module.css';

type Props = {
  note: Note;
  labels: Label[];
  onTrash: () => void;
  /** Defaults to copying the stored note. */
  onCopy?: () => void;
  /** The body kind shown (the editor's draft may differ from the stored note). */
  bodyKind?: NoteBody['kind'];
  /** Defaults to converting the stored note. */
  onCheckboxes?: (kind: NoteBody['kind']) => void;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
};

export function MoreMenu({ note, labels, onTrash, onCopy, bodyKind = note.body.kind, onCheckboxes, size = 'small', portal = true }: Props) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'labels'>('menu');
  const run = (act: () => void) => () => {
    setOpen(false);
    act();
  };
  const toList = bodyKind === 'text';
  const copy = onCopy ?? (() => void actions().copyMany([note.id]));
  const checkboxes = onCheckboxes ?? ((kind: NoteBody['kind']) => void actions().setBodyKind(note.id, kind));
  const content = (
    <Popover.Content className={styles.panel} side="bottom" align="start" sideOffset={4} data-testid="more-panel" aria-label={ui.card.more}>
      {page === 'labels' ? (
        <LabelPicker note={note} labels={labels} />
      ) : (
        <ul className={styles.menu}>
          <li>
            <button type="button" className={styles.item} onClick={run(onTrash)}>
              {ui.card.trash}
            </button>
          </li>
          <li>
            <button type="button" className={styles.item} onClick={() => setPage('labels')} data-testid="more-labels">
              {note.labelIds.length ? ui.card.changeLabels : ui.card.addLabel}
            </button>
          </li>
          <li>
            <button type="button" className={styles.item} aria-disabled="true" title={`${ui.more.drawing} — ${ui.notBuilt}`} data-not-built>
              {ui.more.drawing}
            </button>
          </li>
          <li>
            <button type="button" className={styles.item} onClick={run(copy)} data-testid="more-copy">
              {ui.more.copy}
            </button>
          </li>
          <li>
            <button
              type="button"
              className={styles.item}
              onClick={run(() => checkboxes(toList ? 'list' : 'text'))}
              data-testid="more-checkboxes"
            >
              {toList ? ui.more.checkboxes : ui.more.hideCheckboxes}
            </button>
          </li>
        </ul>
      )}
    </Popover.Content>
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
        <IconButton icon="more_vert" label={ui.card.more} size={size} data-testid="more-trigger" />
      </Popover.Trigger>
      {portal ? <Popover.Portal>{content}</Popover.Portal> : content}
    </Popover.Root>
  );
}
