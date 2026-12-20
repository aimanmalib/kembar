// W12 "Remind me": presets from reminders.json, or "Pick date & time" (date
// and time inputs). The reminder shows as a chip on the card and puts the note
// in the Reminders view; no system notification is ever shown (PRD §3).
// Place and repeat are listed but not in this build (K19).
import * as Popover from '@radix-ui/react-popover';
import { useState, type ReactNode } from 'react';
import config from '../data/reminders.json';
import ui from '../data/ui.json';
import { fromInputs, pickDefault, presets, toInputs } from '../store/reminders.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import styles from './Picker.module.css';

const t = config.text;

type Props = {
  ids: string[];
  /** The current reminder when one note is shown, to prefill the pick form. */
  current?: string | null;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog> (see ColorPicker). */
  portal?: boolean;
  /** Custom trigger (the reminder chip); defaults to the bell button. */
  trigger?: ReactNode;
};

const timeText = (d: Date) => d.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

export function ReminderPicker({ ids, current = null, size = 'small', portal = true, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<'menu' | 'pick'>('menu');
  const [form, setForm] = useState({ date: '', time: '' });
  const [error, setError] = useState(false);
  const now = new Date();

  const save = (at: Date) => {
    void actions().setReminder(ids, at.toISOString());
    setOpen(false);
  };

  const content = (
    <Popover.Content
      className={`${styles.panel} ${styles.reminder}`}
      side="bottom"
      align="start"
      sideOffset={4}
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
                  setForm(toInputs(current && Date.parse(current) > now.getTime() ? new Date(current) : pickDefault(now)));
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
                    void actions().setReminder(ids, null);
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
            save(at);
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
          <p className={styles.formRow}>
            <span className={styles.formLabel}>{t.repeat}</span>
            <span className={styles.formStatic} aria-disabled="true" title={`${t.repeat} — ${ui.notBuilt}`}>
              {t.repeatNone}
            </span>
          </p>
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
