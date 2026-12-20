// The editor footer's "Edited …" text (W03): a time for today, a date otherwise
// (with the year when it is not this year). Locale formatting, no fixed format.
import ui from '../data/ui.json';

export function editedLabel(iso: string, now: Date, locale?: string): string {
  const at = new Date(iso);
  const sameDay = at.toDateString() === now.toDateString();
  const time = sameDay
    ? at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
    : at.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
      });
  return ui.editor.edited.replace('{time}', time);
}
