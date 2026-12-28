// M07 help: every shortcut from the official list, grouped as on the help
// page, and our own two for undo and redo, with the keys for this platform. Ones this build does not do yet stay
// listed and say so, rather than vanishing.
import { useStore } from 'zustand';
import about from '../data/about.json';
import doc from '../data/shortcuts.json';
import ui from '../data/ui.json';
import { formatCombo, type ShortcutDoc } from '../data/shortcuts.ts';
import { ABOUT } from '../app/address.ts';
import { useNavigate } from '../app/links.tsx';
import { Modal } from '../ui/Modal.tsx';
import { BUILT, helpStore } from './actions.ts';
import shared from '../notes/Composer.module.css';
import styles from './ShortcutHelp.module.css';

const platform = (): 'pc' | 'mac' => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? 'mac' : 'pc');

export function ShortcutHelp() {
  const open = useStore(helpStore, (s) => s.open);
  const navigate = useNavigate();
  if (!open) return null;
  const close = () => helpStore.getState().set(false);
  const os = platform();
  return (
    <Modal label={ui.shortcuts.title} onClose={close} className={styles.dialog} part="ShortcutHelp" testId="shortcut-help">
      <h2 className={styles.title}>{ui.shortcuts.title}</h2>
      <div className={styles.groups}>
        {(doc as ShortcutDoc).groups.map((g) => (
          <section key={g.name} className={styles.group} aria-labelledby={`keys-${g.name}`}>
            <h3 id={`keys-${g.name}`} className={styles.groupTitle}>
              {g.name}
            </h3>
            <dl className={styles.list}>
              {g.shortcuts.map((s) => {
                const built = BUILT.has(s.id);
                return (
                  <div key={s.id} className={styles.row} data-built={built} data-testid="shortcut-row" data-id={s.id}>
                    <dt className={styles.action}>
                      {s.action}
                      {!built && <span className={styles.note}>{ui.shortcuts.notBuilt}</span>}
                    </dt>
                    <dd className={styles.keys}>
                      {s.keys.map((c) => (
                        <kbd key={c.join('+')} className={styles.kbd}>
                          {formatCombo(c, os)}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>
      <div className={styles.footer}>
        <button
          type="button"
          className={shared.close}
          onClick={() => {
            close();
            void navigate(ABOUT);
          }}
          data-testid="shortcut-help-about"
        >
          {about.title}
        </button>
        <button type="button" className={shared.close} onClick={close} data-testid="shortcut-help-close" autoFocus>
          {ui.shortcuts.close}
        </button>
      </div>
    </Modal>
  );
}
