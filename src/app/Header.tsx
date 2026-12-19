// V01 header: main menu, wordmark (never the target's logo, K7), search bar,
// refresh, grid/list toggle, settings. Search and refresh arrive in P1d.
import label from '../data/label.json';
import ui from '../data/ui.json';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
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
        <span className={styles.wordmark}>{label.appName}</span>
      </div>
      {compact ? (
        <div className={styles.end}>
          <IconButton icon="search" label={ui.header.search} notBuilt />
          <SettingsMenu onResetDemo={onResetDemo} busy={resetting} />
        </div>
      ) : (
        <>
          <div className={styles.search} role="search" title={`${ui.header.search} — ${ui.notBuilt}`}>
            <Icon name="search" />
            <input
              className={styles.searchInput}
              type="search"
              placeholder={ui.header.search}
              aria-label={ui.header.search}
              aria-disabled="true"
              readOnly
            />
          </div>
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
