// W06 "Edit labels" dialog: create a label, rename one in place (saved on
// Enter or when the field loses focus), delete one after a confirmation. A
// clash with another label's name shows "Label already exists" and keeps the
// old name. Renaming the label being viewed moves the page to its new address.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import rules from '../data/rules.json';
import ui from '../data/ui.json';
import type { Label } from '../store/model.ts';
import { cleanName, findByName } from '../store/labels.ts';
import { actions } from '../store/useNotes.ts';
import { ConfirmDialog } from '../notes/ConfirmDialog.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import { Modal } from '../ui/Modal.tsx';
import shared from '../notes/Composer.module.css';
import styles from './EditLabels.module.css';

type Props = { labels: Label[]; onClose: () => void };

export function EditLabels({ labels, onClose }: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Label | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const create = async () => {
    if (!cleanName(name)) return;
    if (findByName(labels, name)) return setError(ui.labels.exists);
    await actions().createLabel(name);
    setName('');
    setError(null);
  };

  const rename = async (label: Label, next: string) => {
    const clash = findByName(labels, next);
    if (clash && clash.id !== label.id) return setError(ui.labels.exists);
    setError(null);
    if (!(await actions().renameLabel(label.id, next))) return;
    if (pathname === `/label/${encodeURIComponent(label.name)}`)
      navigate(`/label/${encodeURIComponent(cleanName(next))}`, {
        replace: true,
      });
  };

  return (
    <>
      <Modal label={ui.labels.title} onClose={onClose} className={styles.dialog} part="EditLabels" testId="edit-labels-dialog">
        <h2 className={styles.title}>{ui.labels.title}</h2>
        <form
          className={styles.row}
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <IconButton
            icon={name ? 'close' : 'add'}
            label={name ? ui.labels.cancelCreate : ui.labels.create}
            size="small"
            onClick={() => {
              setName('');
              setError(null);
            }}
          />
          <input
            className={styles.input}
            value={name}
            maxLength={rules.labelMaxLength}
            placeholder={ui.labels.create}
            aria-label={ui.labels.create}
            aria-invalid={error !== null}
            aria-describedby={error ? 'labels-error' : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            data-testid="new-label"
          />
          <IconButton icon="check" label={ui.labels.createButton} size="small" type="submit" data-testid="new-label-save" />
        </form>
        {error && (
          <p id="labels-error" className={styles.error} role="alert">
            {error}
          </p>
        )}
        <ul className={styles.list}>
          {labels.map((l) => (
            <LabelRow key={`${l.id}:${l.name}`} label={l} onRename={rename} onDelete={() => setDeleting(l)} />
          ))}
        </ul>
        <div className={styles.footer}>
          <button type="button" className={shared.close} onClick={onClose} data-testid="edit-labels-done">
            {ui.labels.done}
          </button>
        </div>
      </Modal>
      {deleting && (
        <ConfirmDialog
          message={ui.labels.confirmDelete}
          confirm={ui.labels.okDelete}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            void actions().deleteLabel(deleting.id);
            if (pathname === `/label/${encodeURIComponent(deleting.name)}`) navigate('/', { replace: true });
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}

type RowProps = {
  label: Label;
  onRename: (label: Label, name: string) => Promise<void>;
  onDelete: () => void;
};

function LabelRow({ label, onRename, onDelete }: RowProps) {
  const [value, setValue] = useState(label.name);
  const commit = () => {
    if (!cleanName(value)) return setValue(label.name);
    void onRename(label, value).then(() => setValue(label.name));
  };
  return (
    <li className={styles.row} data-testid="label-row">
      <IconButton icon="delete" label={`${ui.labels.delete}: ${label.name}`} size="small" onClick={onDelete} data-testid="label-delete" />
      <input
        className={styles.input}
        value={value}
        maxLength={rules.labelMaxLength}
        aria-label={`${ui.labels.rename}: ${label.name}`}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        data-testid="label-name"
      />
      <IconButton
        icon="edit"
        label={`${ui.labels.rename}: ${label.name}`}
        size="small"
        onClick={(e) => (e.currentTarget.previousElementSibling as HTMLInputElement | null)?.focus()}
      />
    </li>
  );
}
