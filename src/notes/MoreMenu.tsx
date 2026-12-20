// The card and editor "More" menu: Delete note and Add/Change labels (W06);
// drawing, copy and checkboxes are listed but not in this build (K19). Picking
// "Add label" swaps the menu for the label picker in the same popover.
import * as Popover from '@radix-ui/react-popover';
import { useState } from 'react';
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { LabelPicker } from './LabelPicker.tsx';
import styles from './Picker.module.css';

type Props = {
  note: Note;
  labels: Label[];
  onTrash: () => void;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
};

export function MoreMenu({ note, labels, onTrash, size = 'small', portal = true }: Props) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'labels'>('menu');
  const notBuilt = [ui.more.drawing, ui.more.copy, ui.more.checkboxes];
  const content = (
    <Popover.Content className={styles.panel} side="bottom" align="start" sideOffset={4} data-testid="more-panel" aria-label={ui.card.more}>
      {page === 'labels' ? (
        <LabelPicker note={note} labels={labels} />
      ) : (
        <ul className={styles.menu}>
          <li>
            <button
              type="button"
              className={styles.item}
              onClick={() => {
                setOpen(false);
                onTrash();
              }}
            >
              {ui.card.trash}
            </button>
          </li>
          <li>
            <button type="button" className={styles.item} onClick={() => setPage('labels')} data-testid="more-labels">
              {note.labelIds.length ? ui.card.changeLabels : ui.card.addLabel}
            </button>
          </li>
          {notBuilt.map((text) => (
            <li key={text}>
              <button type="button" className={styles.item} aria-disabled="true" title={`${text} — ${ui.notBuilt}`} data-not-built>
                {text}
              </button>
            </li>
          ))}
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
