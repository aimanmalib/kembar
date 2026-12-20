// V02 side drawer. Desktop: expanded (280 px) or a collapsed icon rail, both
// with the active pill. Phone: an overlay over a scrim, closed by Escape, the
// scrim, or picking a view. Hover-to-expand is M04 (P1f). Edit labels opens
// the W06 dialog.
import { useEffect } from 'react';
import { NavLink } from 'react-router';
import ui from '../data/ui.json';
import type { Label } from '../store/model.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import styles from './Drawer.module.css';

type Props = {
  open: boolean;
  compact: boolean;
  labels: Label[];
  onClose: () => void;
  onEditLabels: () => void;
};

type Item = { to: string; icon: IconName; text: string; end?: boolean };

export function Drawer({ open, compact, labels, onClose, onEditLabels }: Props) {
  useEffect(() => {
    if (!compact || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [compact, open, onClose]);

  const items: Item[] = [
    { to: '/', icon: 'lightbulb', text: ui.nav.notes, end: true },
    { to: '/reminders', icon: 'notifications', text: ui.nav.reminders },
    ...labels.map((l): Item => ({
      to: `/label/${encodeURIComponent(l.name)}`,
      icon: 'label',
      text: l.name,
    })),
  ];
  const tail: Item[] = [
    { to: '/archive', icon: 'archive', text: ui.nav.archive },
    { to: '/trash', icon: 'delete', text: ui.nav.trash },
  ];
  const hidden = compact && !open;
  const link = (it: Item) => (
    <li key={it.to}>
      <NavLink
        to={it.to}
        end={it.end}
        className={({ isActive }) => [styles.item, isActive ? styles.active : ''].join(' ')}
        title={open ? undefined : it.text}
        onClick={compact ? onClose : undefined}
        tabIndex={hidden ? -1 : undefined}
      >
        <Icon name={it.icon} />
        <span className={styles.text}>{it.text}</span>
      </NavLink>
    </li>
  );

  return (
    <>
      {compact && open && <div className={styles.scrim} onClick={onClose} data-testid="drawer-scrim" />}
      <nav
        id="drawer"
        className={styles.drawer}
        data-open={open}
        data-testid="drawer"
        aria-label={ui.header.mainMenu}
        aria-hidden={hidden || undefined}
        inert={hidden || undefined}
      >
        <ul className={styles.list}>
          {items.map(link)}
          <li>
            <button
              type="button"
              className={styles.item}
              title={open ? undefined : ui.nav.editLabels}
              tabIndex={hidden ? -1 : undefined}
              onClick={onEditLabels}
              data-testid="edit-labels"
            >
              <Icon name="edit" />
              <span className={styles.text}>{ui.nav.editLabels}</span>
            </button>
          </li>
          {tail.map(link)}
        </ul>
      </nav>
    </>
  );
}
