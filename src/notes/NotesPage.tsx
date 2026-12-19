// One view (Notes, Reminders, a label, Archive, Trash): composer where the
// target shows one, then PINNED / OTHERS sections or the view's empty state.
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Composer } from './Composer.tsx';
import { NoteGrid } from './NoteGrid.tsx';
import { notesFor, sectionsFor, type View } from './views.ts';
import styles from './NotesPage.module.css';

type Props = { view: View; notes: Note[]; labels: Label[]; mode: 'grid' | 'list'; compact: boolean };

const emptyIcon: Record<View['kind'], IconName> = {
  notes: 'lightbulb',
  reminders: 'notifications',
  archive: 'archive',
  trash: 'delete',
  label: 'label',
};

export function NotesPage({ view, notes, labels, mode, compact }: Props) {
  const shown = notesFor(view, notes, labels);
  const { pinned, others } = sectionsFor(view, shown);
  const composer = view.kind === 'notes' || view.kind === 'label' || view.kind === 'reminders';
  return (
    <div className={styles.page} data-testid="notes-page" data-view={view.kind}>
      <h1 className={styles.visuallyHidden}>{heading(view)}</h1>
      {view.kind === 'trash' && <p className={styles.banner}>{ui.trashBanner}</p>}
      {composer && <Composer />}
      {shown.length === 0 ? (
        <div className={styles.empty} data-testid="empty-state">
          <Icon name={emptyIcon[view.kind]} size={120} />
          <p>{ui.empty[view.kind]}</p>
        </div>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className={styles.section} aria-labelledby="pinned-h">
              <h2 id="pinned-h" className={styles.sectionTitle}>
                {ui.sections.pinned}
              </h2>
              <NoteGrid notes={pinned} labels={labels} mode={mode} compact={compact} testId="pinned-grid" />
            </section>
          )}
          <section className={styles.section} aria-labelledby={pinned.length > 0 ? 'others-h' : undefined}>
            {pinned.length > 0 && (
              <h2 id="others-h" className={styles.sectionTitle}>
                {ui.sections.others}
              </h2>
            )}
            <NoteGrid notes={others} labels={labels} mode={mode} compact={compact} testId="others-grid" />
          </section>
        </>
      )}
    </div>
  );
}

function heading(view: View): string {
  return view.kind === 'label' ? view.name : ui.nav[view.kind];
}
