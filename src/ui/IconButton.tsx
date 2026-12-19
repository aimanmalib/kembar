// Round icon button. `notBuilt` = K19: visible, labelled, aria-disabled, with
// the "Not in this build" tooltip, and it does nothing when pressed.
import type { ButtonHTMLAttributes } from 'react';
import ui from '../data/ui.json';
import { Icon, type IconName } from './Icon.tsx';
import styles from './IconButton.module.css';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: IconName;
  label: string;
  notBuilt?: boolean;
  size?: 'normal' | 'small';
};

export function IconButton({ icon, label, notBuilt, size = 'normal', className, onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={[styles.button, size === 'small' ? styles.small : '', className ?? ''].join(' ')}
      aria-label={label}
      title={notBuilt ? `${label} — ${ui.notBuilt}` : label}
      aria-disabled={notBuilt || undefined}
      data-not-built={notBuilt || undefined}
      onClick={notBuilt ? undefined : onClick}
    >
      <Icon name={icon} size={size === 'small' ? 18 : 24} />
    </button>
  );
}
