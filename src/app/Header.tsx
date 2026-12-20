// V01 header: main menu, wordmark (never the target's logo, K7), search bar,
// refresh, grid/list toggle, settings. Search is W07; on a phone the search
// icon opens the search page, where the box takes the wordmark's place.
import { useLocation, useNavigate } from 'react-router';
import label from '../data/label.json';
import ui from '../data/ui.json';
import { IconButton } from '../ui/IconButton.tsx';
import { SearchBox } from './SearchBox.tsx';
import { SettingsMenu } from './SettingsMenu.tsx';
import styles from './Header.module.css';

type Props = {
  compact: boolean;
  drawerOpen: boolean;
  onMenu: () => void;
  layout: 'grid' | 'list';
  onToggleLayout: () => void;
  onResetDemo: () => void;
  resetting: boolean;
};

export function Header({ compact, drawerOpen, onMenu, layout, onToggleLayout, onResetDemo, resetting }: Props) {
  const toList = layout === 'grid';
  const navigate = useNavigate();
  const searching = useLocation().pathname === '/search';
  return (
    <header className={styles.header}>
      <div className={styles.start}>
        <IconButton
          icon="menu"
          label={ui.header.mainMenu}
          aria-expanded={drawerOpen}
          aria-controls="drawer"
          onClick={onMenu}
          data-testid="main-menu"
        />
        {!(compact && searching) && <span className={styles.wordmark}>{label.appName}</span>}
      </div>
      {compact ? (
        <>
          {searching && <SearchBox autoFocus />}
          <div className={styles.end}>
            {!searching && (
              <IconButton icon="search" label={ui.header.search} onClick={() => navigate('/search')} data-testid="search-open" />
            )}
            <SettingsMenu onResetDemo={onResetDemo} busy={resetting} />
          </div>
        </>
      ) : (
        <>
          <SearchBox />
          <div className={styles.end}>
            <IconButton icon="refresh" label={ui.header.refresh} notBuilt />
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
