// W12 reminder chip: the reminder's time; pressing it opens the reminder
// picker (change or remove). A past reminder is struck through.
import config from '../data/reminders.json';
import { chipText, isPast } from '../store/reminders.ts';
import { Icon } from '../ui/Icon.tsx';
import { ReminderPicker } from './ReminderPicker.tsx';
import styles from './ReminderChip.module.css';

type Props = {
  noteId: string;
  at: string;
  className?: string;
  disabled?: boolean;
  portal?: boolean;
};

export function ReminderChip({ noteId, at, className, disabled, portal }: Props) {
  const now = new Date();
  const text = chipText(at, now);
  const chip = (
    <button
      type="button"
      className={`${className ?? ''} ${styles.button}`}
      data-testid="reminder-chip"
      data-past={isPast(at, now)}
      disabled={disabled}
      aria-label={`${config.text.edit}: ${text}`}
      title={config.text.edit}
    >
      <Icon name="alarm" size={16} />
      <span>{text}</span>
    </button>
  );
  if (disabled) return chip;
  return <ReminderPicker ids={[noteId]} current={at} trigger={chip} portal={portal} />;
}
