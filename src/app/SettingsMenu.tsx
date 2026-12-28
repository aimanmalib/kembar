// Settings menu. Non-modal so Radix does not inject a scroll-lock <style>
// element, which the site's CSP (style-src via default-src 'self') would block.
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useRef, useState } from 'react';
import about from '../data/about.json';
import ui from '../data/ui.json';
import { aboveLabel } from '../label/labelHeight.ts';
import { prefsStore } from '../store/prefs.ts';
import { usePrefs } from '../store/usePrefs.ts';
import { helpStore } from '../keys/actions.ts';
import { ConfirmDialog } from '../notes/ConfirmDialog.tsx';
import { PartsMenuItem } from '../parts/PartsToggle.tsx';
import { ABOUT } from './address.ts';
import { useNavigate } from './links.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import styles from './Shell.module.css';

type Props = { onResetDemo?: (() => void) | undefined; busy: boolean };

export function SettingsMenu({ onResetDemo, busy }: Props) {
  const { theme } = usePrefs();
  const dark = theme === 'dark';
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [askReset, setAskReset] = useState(false);
  const navigate = useNavigate();
  const leaving = useRef(false);
  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger ref={trigger} className={styles.iconButton} aria-label="Settings" data-part="SettingsMenu" data-testid="settings-trigger">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
            <path
              fill="currentColor"
              d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.2-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.8 1.7 1L11 21h4l.4-2.9c.6-.2 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
              transform="translate(-1 0)"
            />
          </svg>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            className={styles.menu}
            align="end"
            sideOffset={4}
            collisionPadding={aboveLabel()}
            data-part="SettingsMenu"
            // The page about this build takes the focus itself; anything else returns it to the gear.
            onCloseAutoFocus={(e) => {
              if (leaving.current) e.preventDefault();
              leaving.current = false;
            }}
          >
            {onResetDemo && (
              <Menu.Item className={styles.menuItem} disabled={busy} onSelect={() => setAskReset(true)} data-testid="reset-demo">
                {ui.reset.open}
              </Menu.Item>
            )}
            <Menu.Item className={styles.menuItem} onSelect={() => setOpen(true)} data-testid="settings-open">
              {ui.settings.open}
            </Menu.Item>
            <Menu.Item
              className={styles.menuItem}
              onSelect={() => prefsStore.set({ theme: dark ? 'light' : 'dark' })}
              data-testid="theme-toggle"
            >
              {dark ? ui.settings.darkOff : ui.settings.darkOn}
            </Menu.Item>
            <Menu.Item className={styles.menuItem} onSelect={() => helpStore.getState().set(true)} data-testid="shortcuts-open">
              {ui.settings.shortcuts}
            </Menu.Item>
            <PartsMenuItem className={styles.menuItem} />
            <Menu.Item
              className={styles.menuItem}
              onSelect={() => {
                leaving.current = true;
                void navigate(ABOUT);
              }}
              data-testid="about-open"
            >
              {about.title}
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      {open && <SettingsDialog onClose={() => setOpen(false)} returnTo={trigger} />}
      {askReset && (
        <ConfirmDialog
          message={ui.reset.confirm}
          confirm={ui.reset.ok}
          returnTo={trigger}
          onCancel={() => setAskReset(false)}
          onConfirm={() => {
            setAskReset(false);
            onResetDemo?.();
          }}
        />
      )}
    </>
  );
}
