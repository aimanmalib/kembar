// H10 "Change list & sharing settings": a window with the list options, applied
// on Save. Cancel, Escape and a click outside leave everything as it was.
import { useEffect, useState, type RefObject } from 'react';
import ui from '../data/ui.json';
import { prefsStore } from '../store/prefs.ts';
import { Icon } from '../ui/Icon.tsx';
import { Modal } from '../ui/Modal.tsx';
import shared from '../notes/Composer.module.css';
import styles from './SettingsDialog.module.css';

const LIST_OPTIONS = ['newItemsBottom', 'checkedItemsBottom'] as const;

type Props = { onClose: () => void; returnTo: RefObject<HTMLElement | null> };

export function SettingsDialog({ onClose, returnTo }: Props) {
  const [draft, setDraft] = useState(() => {
    const { newItemsBottom, checkedItemsBottom } = prefsStore.get();
    return { newItemsBottom, checkedItemsBottom };
  });

  // The menu item that opened this is gone by now, so focus goes back to the gear.
  useEffect(() => () => returnTo.current?.focus(), [returnTo]);

  return (
    <Modal label={ui.settings.title} onClose={onClose} className={styles.dialog} part="SettingsDialog" testId="settings-dialog">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          prefsStore.set(draft);
          onClose();
        }}
      >
        <h2 className={styles.title}>{ui.settings.title}</h2>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>{ui.settings.lists}</legend>
          {LIST_OPTIONS.map((id) => (
            <label key={id} className={styles.option}>
              <span>{ui.settings[id]}</span>
              <span className={styles.box}>
                {/* The native checkbox sits over our icon, so both themes get a readable box. */}
                <input
                  type="checkbox"
                  className={styles.check}
                  checked={draft[id]}
                  onChange={(e) => setDraft((d) => ({ ...d, [id]: e.target.checked }))}
                />
                <Icon name={draft[id] ? 'check_box' : 'check_box_outline_blank'} size={20} />
              </span>
            </label>
          ))}
        </fieldset>
        <div className={styles.footer}>
          <button type="button" className={shared.close} onClick={onClose} data-testid="settings-cancel">
            {ui.settings.cancel}
          </button>
          <button type="submit" className={shared.close} data-testid="settings-save">
            {ui.settings.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
