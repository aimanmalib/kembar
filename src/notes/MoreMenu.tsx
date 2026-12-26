// The card and editor "More" menu: Delete note, Add/Change labels (W06), Make
// a copy and Show/Hide checkboxes (W15); drawing is listed but not in this
// build. Picking "Add label" swaps the menu for the label picker in the
// same popover. The caller supplies every action, because the editor and the
// composer act on an unsaved draft; the composer has no delete or copy yet.
import * as Popover from '@radix-ui/react-popover';
import { useState } from 'react';
import ui from '../data/ui.json';
import { aboveLabel } from '../label/labelHeight.ts';
import type { Label, NoteBody } from '../store/model.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { LabelPicker } from './LabelPicker.tsx';
import styles from './Picker.module.css';

type Props = {
  /** Labels on the note or draft. */
  labelIds: string[];
  labels: Label[];
  onToggleLabel: (labelId: string) => void;
  onTrash?: () => void;
  onCopy?: () => void;
  bodyKind: NoteBody['kind'];
  onCheckboxes: (kind: NoteBody['kind']) => void;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
};

export function MoreMenu({ labelIds, labels, onToggleLabel, onTrash, onCopy, bodyKind, onCheckboxes, size = 'small', portal = true }: Props) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'labels'>('menu');
  const run = (act: () => void) => () => {
    setOpen(false);
    act();
  };
  const toList = bodyKind === 'text';
  const content = (
    <Popover.Content className={styles.panel} side="bottom" align="start" sideOffset={4} collisionPadding={aboveLabel()} data-part="MoreMenu" data-testid="more-panel" aria-label={ui.card.more}>
      {page === 'labels' ? (
        <LabelPicker labels={labels} state={(id) => labelIds.includes(id)} onToggle={onToggleLabel} />
      ) : (
        <ul className={styles.menu}>
          {onTrash && (
            <li>
              <button type="button" className={styles.item} onClick={run(onTrash)}>
                {ui.card.trash}
              </button>
            </li>
          )}
          <li>
            <button type="button" className={styles.item} onClick={() => setPage('labels')} data-testid="more-labels">
              {labelIds.length ? ui.card.changeLabels : ui.card.addLabel}
            </button>
          </li>
          <li>
            <button type="button" className={styles.item} aria-disabled="true" title={`${ui.more.drawing} — ${ui.notBuilt}`} data-not-built>
              {ui.more.drawing}
            </button>
          </li>
          {onCopy && (
            <li>
              <button type="button" className={styles.item} onClick={run(onCopy)} data-testid="more-copy">
                {ui.more.copy}
              </button>
            </li>
          )}
          <li>
            <button
              type="button"
              className={styles.item}
              onClick={run(() => onCheckboxes(toList ? 'list' : 'text'))}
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
