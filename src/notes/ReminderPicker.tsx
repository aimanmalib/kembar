// W12 "Remind me": presets from reminders.json, or "Pick date & time" (date
// and time inputs). The reminder shows as a chip on the card and puts the note
// in the Reminders view; no system notification is ever shown (ADR 0013).
// It can repeat (H05). Place is listed but not in this build.
import * as Popover from '@radix-ui/react-popover';
import { useState, type ReactNode } from 'react';
import config from '../data/reminders.json';
import ui from '../data/ui.json';
import { aboveLabel } from '../label/labelHeight.ts';
import type { Reminder, Repeat } from '../store/model.ts';
import { dueAt, fromInputs, pickDefault, presets, toInputs } from '../store/reminders.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import styles from './Picker.module.css';

const t = config.text;

type Props = {
  /** Called with the chosen reminder, or null to remove it. */
  onSet: (reminder: Reminder | null) => void;
  /** The current reminder when one note is shown, to prefill the pick form. */
  current?: Reminder | null;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
  /** Custom trigger (the reminder chip); defaults to the bell button. */
  trigger?: ReactNode;
};

const timeText = (d: Date) => d.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** The pick form; `repeat` is '' for a reminder that happens once. */
type Form = { date: string; time: string; repeat: Repeat | '' };

export function ReminderPicker({ onSet, current = null, size = 'small', portal = true, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'pick'>('menu');
  const [form, setForm] = useState<Form>({ date: '', time: '', repeat: '' });
  const [error, setError] = useState(false);
  const now = new Date();

  const due = current && dueAt(current, now);

  const save = (at: Date, repeat?: Repeat) => {
    // Saving the form unchanged keeps the first time, so a monthly reminder on
    // the 31st does not become one on the 28th.
    const same = due && toInputs(due).date === toInputs(at).date && toInputs(due).time === toInputs(at).time && current.repeat === repeat;
    if (!same) onSet({ at: at.toISOString(), repeat });
    setOpen(false);
  };

  const content = (
    <Popover.Content
      className={`${styles.panel} ${styles.reminder}`}
      side="bottom"
      align="start"
      sideOffset={4}
      collisionPadding={aboveLabel()}
      data-part="ReminderPicker"
      data-testid="reminder-panel"
      aria-label={t.remindMe}
    >
      {page === 'menu' ? (
        <>
          <p className={styles.heading}>{t.title}</p>
          <ul className={styles.menu}>
            {presets(now).map((p) => (
              <li key={p.id}>
                <button type="button" className={styles.item} onClick={() => save(p.at)} data-testid={`reminder-${p.id}`}>
                  <span className={styles.grow}>{p.label}</span>
                  <span className={styles.meta}>{timeText(p.at)}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={styles.item}
                data-testid="reminder-pick"
                onClick={() => {
                  setForm({ ...toInputs(due && due.getTime() > now.getTime() ? due : pickDefault(now)), repeat: current?.repeat ?? '' });
                  setError(false);
                  setPage('pick');
                }}
              >
                {t.pick}
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} aria-disabled="true" title={`${t.place} — ${ui.notBuilt}`} data-not-built>
                {t.place}
              </button>
            </li>
            {current && (
              <li>
                <button
                  type="button"
                  className={`${styles.item} ${styles.divided}`}
                  data-testid="reminder-remove"
                  onClick={() => {
                    onSet(null);
                    setOpen(false);
                  }}
                >
                  {t.remove}
                </button>
              </li>
            )}
          </ul>
        </>
      ) : (
        <form
          className={styles.pickForm}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const at = fromInputs(form.date, form.time);
            if (!at || at.getTime() <= Date.now()) return setError(true);
            save(at, form.repeat || undefined);
          }}
        >
          <div className={styles.pickHead}>
            <IconButton icon="arrow_back" label={t.back} size="small" onClick={() => setPage('menu')} data-testid="reminder-back" />
            <p className={styles.heading}>{t.pick}</p>
          </div>
          <label className={styles.formRow}>
            <span className={styles.formLabel}>{t.date}</span>
            <input
              type="date"
              className={styles.formInput}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              data-testid="reminder-date"
            />
          </label>
          <label className={styles.formRow}>
            <span className={styles.formLabel}>{t.time}</span>
            <input
              type="time"
              className={styles.formInput}
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              data-testid="reminder-time"
            />
          </label>
          <label className={styles.formRow}>
            <span className={styles.formLabel}>{t.repeat}</span>
            <span className={styles.selectBox}>
              <select
                className={`${styles.formInput} ${styles.select}`}
                value={form.repeat}
                onChange={(e) => setForm({ ...form, repeat: e.target.value as Form['repeat'] })}
                data-testid="reminder-repeat"
              >
                <option value="">{t.repeatNone}</option>
                {config.repeats.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <Icon name="arrow_drop_down" size={20} />
            </span>
          </label>
          {error && (
            <p className={styles.error} role="alert">
              {t.past}
            </p>
          )}
          <div className={styles.formActions}>
            <button type="submit" className={styles.save} data-testid="reminder-save">
              {t.save}
            </button>
          </div>
        </form>
      )}
    </Popover.Content>
  );

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPage('menu');
      }}
    >
      <Popover.Trigger asChild>
        {trigger ?? <IconButton icon="add_alert" label={t.remindMe} size={size} data-testid="reminder-trigger" />}
      </Popover.Trigger>
      {portal ? <Popover.Portal>{content}</Popover.Portal> : content}
    </Popover.Root>
  );
}
