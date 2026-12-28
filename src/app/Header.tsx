// V01 header: main menu, our own logo and wordmark (never the target's), search bar,
// refresh, grid/list toggle, settings. Search is W07; on a phone the search
// icon opens the search page, where the box takes the wordmark's place.
import { useRef, useState, type CSSProperties } from 'react';
import { useLocation } from 'react-router';
import logo from '../../brand/logo.svg';
import label from '../data/label.json';
import ui from '../data/ui.json';
import { toastStore } from '../store/toast.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { SearchBox } from './SearchBox.tsx';
import { SettingsMenu } from './SettingsMenu.tsx';
import { isAt, SEARCH } from './address.ts';
import { useNavigate } from './links.tsx';
import styles from './Header.module.css';

type Props = {
  compact: boolean;
  drawerOpen: boolean;
  onMenu: () => void;
  layout: 'grid' | 'list';
  onToggleLayout: () => void;
  /** Left out where there is nothing to reset: the dossier starts over with every reload. */
  onResetDemo?: (() => void) | undefined;
  resetting: boolean;
};

export function Header({ compact, drawerOpen, onMenu, layout, onToggleLayout, onResetDemo, resetting }: Props) {
  const toList = layout === 'grid';
  const navigate = useNavigate();
  const searching = isAt(useLocation().pathname, SEARCH);
  return (
    <header className={styles.header} data-part="Header">
      <div className={styles.start}>
        <IconButton
          icon="menu"
          label={ui.header.mainMenu}
          aria-expanded={drawerOpen}
          aria-controls="drawer"
          onClick={onMenu}
          data-testid="main-menu"
          data-keep-clear
        />
        {!(compact && searching) && (
          <span className={styles.brand} data-keep-clear>
            <img className={styles.logo} src={logo} alt="" data-testid="logo" />
            <span className={styles.wordmark}>{label.appName}</span>
          </span>
        )}
      </div>
      {compact ? (
        <>
          {searching && <SearchBox autoFocus />}
          <div className={styles.end}>
            {!searching && (
              <IconButton icon="search" label={ui.header.search} onClick={() => navigate(SEARCH)} data-testid="search-open" />
            )}
            <SettingsMenu onResetDemo={onResetDemo} busy={resetting} />
          </div>
        </>
      ) : (
        <>
          <SearchBox />
          <div className={styles.end}>
            <RefreshButton />
            <IconButton
              icon={toList ? 'view_agenda' : 'grid_view'}
              label={toList ? ui.header.listView : ui.header.gridView}
              onClick={onToggleLayout}
              data-testid="layout-toggle"
            />
            <SettingsMenu onResetDemo={onResetDemo} busy={resetting} />
          </div>
        </>
      )}
    </header>
  );
}

/** Reads the notes from storage again; the icon turns once so the press is answered even when nothing changed. */
function RefreshButton() {
  const [turns, setTurns] = useState(0);
  const busy = useRef(false);
  const refresh = () => {
    if (busy.current) return;
    busy.current = true;
    setTurns((t) => t + 1);
    actions()
      .refresh()
      .catch(() => toastStore.getState().show(ui.header.refreshFailed, false))
      .finally(() => {
        busy.current = false;
      });
  };
  return (
    <IconButton
      icon="refresh"
      label={ui.header.refresh}
      className={styles.refresh}
      style={{ '--turns': turns } as CSSProperties}
      onClick={refresh}
      data-testid="refresh"
    />
  );
}
