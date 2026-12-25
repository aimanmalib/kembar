// W06 "Label note": filter labels by name, tick to add or remove, or create
// the typed name when no label has it. Enter does the same as a click on the
// exact match (toggle) or on "Create". With several notes selected (W11) a
// label on only some of them shows as mixed.
import { useState } from 'react';
import rules from '../data/rules.json';
import ui from '../data/ui.json';
import type { Label } from '../store/model.ts';
import { cleanName, findByName } from '../store/labels.ts';
import { actions } from '../store/useNotes.ts';
import { Icon } from '../ui/Icon.tsx';
import styles from './Picker.module.css';

type Props = {
  labels: Label[];
  /** Whether the label is on; 'mixed' when only some of the selected notes have it. */
  state: (labelId: string) => boolean | 'mixed';
  onToggle: (labelId: string) => void;
};

const icons = { true: 'check_box', false: 'check_box_outline_blank', mixed: 'indeterminate_check_box' } as const;

export function LabelPicker({ labels, state, onToggle }: Props) {
  const [text, setText] = useState('');
  const key = cleanName(text).toLocaleLowerCase();
  const shown = key ? labels.filter((l) => l.name.toLocaleLowerCase().includes(key)) : labels;
  const exact = findByName(labels, text);

  const create = async () => {
    const id = await actions().createLabel(text);
    if (id) onToggle(id);
    setText('');
  };

  return (
    <div className={styles.picker} data-part="LabelPicker" data-testid="label-picker">
      <p className={styles.heading}>{ui.picker.title}</p>
      <div className={styles.field}>
        <input
          className={styles.input}
          value={text}
          maxLength={rules.labelMaxLength}
          placeholder={ui.picker.placeholder}
          aria-label={ui.picker.placeholder}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !key) return;
            e.preventDefault();
            if (exact) onToggle(exact.id);
            else void create();
          }}
          data-testid="label-picker-input"
        />
        <Icon name="search" size={18} />
      </div>
      <ul className={styles.list}>
        {shown.map((l) => {
          const on = state(l.id);
          return (
            <li key={l.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                className={styles.row}
                onClick={() => onToggle(l.id)}
              >
                <Icon name={icons[`${on}`]} size={18} />
                <span className={styles.name}>{l.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {labels.length === 0 && !key && <p className={styles.hint}>{ui.picker.none}</p>}
      {key && !exact && (
        <button type="button" className={styles.create} onClick={() => void create()} data-testid="label-picker-create">
          <Icon name="add" size={18} />
          <span className={styles.name}>{ui.picker.create.replace('{name}', cleanName(text))}</span>
        </button>
      )}
    </div>
  );
}
