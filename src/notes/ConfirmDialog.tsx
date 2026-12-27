// Confirmations before something that Undo cannot bring back: "Empty Trash" and
// "Delete forever" (W09), and "Reset demo".
import { useEffect, type RefObject } from 'react';
import ui from '../data/ui.json';
import { Modal } from '../ui/Modal.tsx';
import shared from './Composer.module.css';
import styles from './Editor.module.css';

type Props = {
  message: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Where the focus goes afterwards, when what opened this is gone by then (a menu item). */
  returnTo?: RefObject<HTMLElement | null>;
};

export function ConfirmDialog({ message, confirm, onConfirm, onCancel, returnTo }: Props) {
  useEffect(() => () => returnTo?.current?.focus(), [returnTo]);
  return (
    <Modal label={message} onClose={onCancel} className={styles.confirm} part="ConfirmDialog" testId="confirm-dialog">
      <p className={styles.confirmText}>{message}</p>
      <div className={styles.confirmActions}>
        <button type="button" className={shared.close} onClick={onCancel}>
          {ui.trash.cancel}
        </button>
        <button type="button" className={shared.close} onClick={onConfirm} data-testid="confirm-ok">
          {confirm}
        </button>
      </div>
    </Modal>
  );
}
