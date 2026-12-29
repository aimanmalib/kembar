// App frame: header, drawer and the routed views (H06 addresses: home,
// reminders, archive, trash, label/<name>), plus the fixed event label.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useSearchParams } from 'react-router';
import label from './data/label.json';
import ui from './data/ui.json';
import { actions, useNotes, useNotesInit } from './store/useNotes.ts';
import { prefsStore } from './store/prefs.ts';
import { usePrefs, useThemeAttribute } from './store/usePrefs.ts';
import { LoadingSkeleton } from './notes/LoadingSkeleton.tsx';
import { ABOUT, isAt, listQuery, TWO_TABS } from './app/address.ts';
import { CaseBar } from './app/CaseBar.tsx';
import { DossierBar } from './app/DossierBar.tsx';
import { hardCase, inDossier, side } from './app/dossier.ts';
import { Navigate } from './app/links.tsx';
import { withLabel } from './app/title.ts';
import about from './data/about.json';
import { AboutPage } from './about/AboutPage.tsx';
import { offerCopy } from './twoTabs/copies.ts';
import { TwoTabsPage } from './twoTabs/TwoTabsPage.tsx';
import { LabelBar } from './label/LabelBar.tsx';
import { Header } from './app/Header.tsx';
import { Drawer } from './app/Drawer.tsx';
import { useCompact, useRailWidth } from './app/useWidth.ts';
import { NotesPage } from './notes/NotesPage.tsx';
import { labelIn, labelPath, type View } from './notes/views.ts';
import { readQuery } from './notes/search.ts';
import { SaveAlert } from './ui/SaveAlert.tsx';
import { Toast } from './ui/Toast.tsx';
import { EditLabels } from './labels/EditLabels.tsx';
import { SelectionBar } from './notes/SelectionBar.tsx';
import { selection } from './store/selection.ts';
import type { Snapshot } from './store/model.ts';
import { useShortcuts } from './keys/useShortcuts.ts';
import { ShortcutHelp } from './keys/ShortcutHelp.tsx';
import { PartsOverlay } from './parts/PartsOverlay.tsx';
import styles from './app/Shell.module.css';

offerCopy();

export default function App() {
  // Address changes are applied at once. As transitions they come a moment later, and the
  // first letter typed after Enter on a card would reach the grid, where `e` archives.
  // Only the letters typed in search stay transitions (see SearchBox).
  return (
    <BrowserRouter useTransitions={false}>
      <Screen />
    </BrowserRouter>
  );
}

/** /two-tabs stands outside the frame below: it must not open the visitor's notes. A copy never holds two more. */
function Screen() {
  const { pathname } = useLocation();
  return isAt(pathname, TWO_TABS) && !side ? <TwoTabsPage /> : <Frame />;
}

function Frame() {
  useNotesInit();
  useShortcuts();
  const stored = useNotes((s) => s.snapshot);
  const composing = useNotes((s) => s.composing);
  // A note the open composer is still writing is stored, but its card appears when the composer closes.
  const snapshot = useMemo(
    () => (stored && composing ? { ...stored, notes: stored.notes.filter((n) => n.id !== composing) } : stored),
    [stored, composing],
  );
  const status = useNotes((s) => s.status);
  const saving = useNotes((s) => s.saving > 0);
  const { layout: mode, theme, drawer: chosen } = usePrefs();
  useThemeAttribute(theme);
  const compact = useCompact();
  const [resetting, setResetting] = useState(false);
  const [editLabels, setEditLabels] = useState(false);
  // V02: on a phone the drawer opens for one visit. Elsewhere the visitor's stored
  // choice wins; before any choice, narrow windows start with the icon rail.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const railWidth = useRailWidth();
  const open = compact ? phoneOpen : chosen ? chosen === 'open' : !railWidth;
  const closePhone = useCallback(() => setPhoneOpen(false), []);

  // Before the first paint: the sizes of the phone layout hang on it (tokens.css).
  useLayoutEffect(() => {
    document.documentElement.dataset.compact = String(compact);
  }, [compact]);

  // W11: a selection belongs to one view; a note opened over it is the same view.
  const { pathname, search } = useLocation();
  const list = listQuery(search);
  useEffect(() => selection().clear(), [pathname, list]);

  const onAbout = isAt(pathname, ABOUT);
  useEffect(() => {
    const name = onAbout ? about.title : inDossier ? ui.dossier.title : hardCase ? ui.cases.names[hardCase] : '';
    document.title = withLabel(name ? `${name} · ${label.appName}` : label.appName, label.titleSuffix);
  }, [onAbout]);

  async function onReset() {
    setResetting(true);
    try {
      await actions().reset();
    } finally {
      setResetting(false);
    }
  }

  const shown = compact ? 'grid' : mode;
  const page = (view: View) => <Page view={view} snapshot={snapshot} mode={shown} compact={compact} />;
  return (
    <div data-part="App">
      <Header
        compact={compact}
        drawerOpen={open}
        onMenu={() => (compact ? setPhoneOpen(!open) : prefsStore.set({ drawer: open ? 'rail' : 'open' }))}
        layout={mode}
        onToggleLayout={() => prefsStore.set({ layout: mode === 'grid' ? 'list' : 'grid' })}
        onResetDemo={inDossier || hardCase ? undefined : onReset}
        resetting={resetting}
      />
      <div className={styles.body}>
        <Drawer
          open={open}
          compact={compact}
          labels={snapshot?.labels ?? []}
          onClose={closePhone}
          onEditLabels={() => {
            closePhone();
            setEditLabels(true);
          }}
        />
        <main
          id="app"
          className={styles.main}
          data-testid="app-shell"
          data-status={status}
          data-note-count={snapshot?.notes.length ?? 0}
          data-label-count={snapshot?.labels.length ?? 0}
          data-saving={saving}
          aria-busy={status === 'loading'}
        >
          {status === 'memory' && (
            <p className={styles.storageBanner} role="alert" data-testid="memory-banner">
              {ui.status.memory}
            </p>
          )}
          <SaveAlert place="page" />
          {inDossier && !onAbout && <DossierBar />}
          {hardCase && !onAbout && <CaseBar name={hardCase} />}
          {status === 'loading' && !onAbout && <LoadingSkeleton />}
          <Routes>
            <Route index element={page({ kind: 'notes' })} />
            <Route path="reminders" element={page({ kind: 'reminders' })} />
            <Route path="archive" element={page({ kind: 'archive' })} />
            <Route path="trash" element={page({ kind: 'trash' })} />
            <Route path="label/:name" element={<LabelPage snapshot={snapshot} mode={shown} compact={compact} />} />
            <Route path="search" element={<SearchPage snapshot={snapshot} mode={shown} compact={compact} />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      {editLabels && snapshot && <EditLabels labels={snapshot.labels} onClose={() => setEditLabels(false)} />}
      <SelectionBar />
      <ShortcutHelp />
      <Toast />
      <LabelBar />
      <PartsOverlay />
    </div>
  );
}

type PageProps = {
  view: View;
  snapshot: Snapshot | null;
  mode: 'grid' | 'list';
  compact: boolean;
};

function Page({ view, snapshot, mode, compact }: PageProps) {
  if (!snapshot) return null;
  return <NotesPage view={view} notes={snapshot.notes} labels={snapshot.labels} mode={mode} compact={compact} />;
}

function LabelPage({ snapshot, mode, compact }: Omit<PageProps, 'view'>) {
  const name = labelIn(useLocation().pathname);
  const label = snapshot?.labels.find((l) => l.name === name);
  const [last, setLast] = useState(label);
  if (label && label !== last) setLast(label);
  if (snapshot && !label) {
    // The label on screen was renamed (here or in another tab): follow it. Any other unknown name goes to Notes.
    const renamed = last?.name === name ? snapshot.labels.find((l) => l.id === last.id) : undefined;
    return <Navigate to={renamed ? labelPath(renamed.name) : '/'} replace />;
  }
  return <Page view={{ kind: 'label', name }} snapshot={snapshot} mode={mode} compact={compact} />;
}

function SearchPage({ snapshot, mode, compact }: Omit<PageProps, 'view'>) {
  const [params] = useSearchParams();
  return <Page view={{ kind: 'search', query: readQuery(params) }} snapshot={snapshot} mode={mode} compact={compact} />;
}
