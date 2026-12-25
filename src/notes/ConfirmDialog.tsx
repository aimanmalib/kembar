// W09 confirmations: "Empty Trash" and "Delete forever".
import ui from '../data/ui.json';
import { Modal } from '../ui/Modal.tsx';
import shared from './Composer.module.css';
import styles from './Editor.module.css';

type Props = { message: string; confirm: string; onConfirm: () => void; onCancel: () => void };

export function ConfirmDialog({ message, confirm, onConfirm, onCancel }: Props) {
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
