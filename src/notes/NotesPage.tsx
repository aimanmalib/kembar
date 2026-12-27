// One view (Notes, Reminders, a label, Archive, Trash): composer where the
// target shows one, then PINNED / OTHERS sections or the view's empty state.
import { useEffect, useState } from 'react';
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { findByName } from '../store/labels.ts';
import { actions } from '../store/useNotes.ts';
import { toastStore } from '../store/toast.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { NoteEditor } from './NoteEditor.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Composer } from './Composer.tsx';
import { NoteGrid } from './NoteGrid.tsx';
import { isActive } from './search.ts';
import { ActiveFilter, SearchFacets } from './SearchFacets.tsx';
import { useOpenNote } from './useOpenNote.ts';
import { notesFor, sectionsFor, type View } from './views.ts';
import styles from './NotesPage.module.css';

type Props = {
  view: View;
  notes: Note[];
  labels: Label[];
  mode: 'grid' | 'list';
  compact: boolean;
};

const emptyIcon: Record<View['kind'], IconName> = {
  notes: 'lightbulb',
  reminders: 'notifications',
  archive: 'archive',
  trash: 'delete',
  label: 'label',
  search: 'search',
};

export function NotesPage({ view, notes, labels, mode, compact }: Props) {
  const shown = notesFor(view, notes, labels);
  const { pinned, others } = sectionsFor(view, shown);
  const composer = view.kind === 'notes' || view.kind === 'label' || view.kind === 'reminders';
  const address = useOpenNote();
  const asked = address.id !== null && notes.some((n) => n.id === address.id && n.trashedAt === null) ? address.id : null;
  // The editor on screen follows the address, but stays after Back until it has saved and shrunk into its card.
  const [followed, setFollowed] = useState(asked);
  const [editing, setEditing] = useState(asked);
  if (asked !== followed) {
    setFollowed(asked);
    if (asked) setEditing(asked);
  }
  // An address that names no note, or one that is in Trash, becomes the address of the list.
  const stray = address.id !== null && asked === null;
  useEffect(() => {
    if (stray) address.close();
  }, [stray]);
  const [confirm, setConfirm] = useState<{ kind: 'empty' } | { kind: 'delete'; note: Note } | null>(null);
  const grid = {
    labels,
    mode,
    compact,
    span: Math.max(pinned.length, others.length),
    onOpen: address.open,
    onDeleteForever: (note: Note) => setConfirm({ kind: 'delete', note }),
  };
  // M09: cards move within their own section; Trash keeps its order.
  const movable = view.kind !== 'trash';
  // A phone has no Ctrl+Z, so a drop offers Undo as Archive and Trash do.
  const moveIn = (section: Note[]) => (id: string, to: number) => {
    toastStore.getState().show(ui.toast.moved);
    void actions().move(
      section.map((n) => n.id),
      id,
      to,
    );
  };
  const facets = view.kind === 'search' && !isActive(view.query);
  return (
    <div className={styles.page} data-part="NotesPage" data-testid="notes-page" data-view={view.kind}>
      <h1 className={styles.visuallyHidden}>{heading(view)}</h1>
      {view.kind === 'trash' && (
        <div className={styles.trashBar}>
          <p className={styles.banner}>{ui.trashBanner}</p>
          {shown.length > 0 && (
            <button type="button" className={styles.emptyTrash} onClick={() => setConfirm({ kind: 'empty' })} data-testid="empty-trash">
              {ui.trash.empty}
            </button>
          )}
        </div>
      )}
      {composer && <Composer viewLabel={view.kind === 'label' ? findByName(labels, view.name)?.id : undefined} />}
      {view.kind === 'search' && <ActiveFilter query={view.query} />}
      {facets ? (
        <SearchFacets notes={notes} labels={labels} />
      ) : shown.length === 0 ? (
        <div className={styles.empty} data-testid="empty-state">
          <Icon name={emptyIcon[view.kind]} size={120} />
          <p>{ui.empty[view.kind]}</p>
        </div>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className={styles.section} aria-labelledby="pinned-h">
              <NoteGrid
                notes={pinned}
                {...grid}
                heading={{ id: 'pinned-h', text: ui.sections.pinned }}
                onMove={movable ? moveIn(pinned) : undefined}
                testId="pinned-grid"
              />
            </section>
          )}
          {others.length > 0 && (
            <section className={styles.section} aria-labelledby={pinned.length > 0 ? 'others-h' : undefined}>
              <NoteGrid
                notes={others}
                {...grid}
                heading={pinned.length > 0 ? { id: 'others-h', text: ui.sections.others } : undefined}
                onMove={movable ? moveIn(others) : undefined}
                testId="others-grid"
              />
            </section>
          )}
        </>
      )}
      {editing && (
        <NoteEditor
          id={editing}
          leaving={asked !== editing}
          onClose={() => {
            setEditing(null);
            address.close();
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          message={confirm.kind === 'empty' ? ui.trash.confirm : ui.trash.confirmDelete}
          confirm={confirm.kind === 'empty' ? ui.trash.ok : ui.trash.okDelete}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            void (confirm.kind === 'empty' ? actions().emptyTrash() : actions().deleteForever([confirm.note.id]));
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function heading(view: View): string {
  if (view.kind === 'search') return ui.search.results;
  return view.kind === 'label' ? view.name : ui.nav[view.kind];
}
