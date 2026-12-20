// Reminder times (W12). Pure: the presets live in reminders.json and are
// resolved against `now` in local time. Reminders are stored as ISO strings;
// no system notification is ever shown (PRD §3).
import config from '../data/reminders.json';

export type Preset = { id: string; label: string; at: Date };

type PresetRule = { id: string; label: string; hour: number; days?: number; weekday?: number };

function resolve(rule: PresetRule, now: Date): Date {
  const at = new Date(now);
  at.setHours(rule.hour, 0, 0, 0);
  if (rule.weekday !== undefined) {
    const ahead = (rule.weekday - now.getDay() + 7) % 7 || 7;
    at.setDate(at.getDate() + ahead);
  } else {
    at.setDate(at.getDate() + (rule.days ?? 0));
  }
  return at;
}

/** Presets still in the future at `now` ("Later today" drops out in the evening). */
export function presets(now: Date, rules: PresetRule[] = config.presets): Preset[] {
  return rules.map((r) => ({ id: r.id, label: r.label, at: resolve(r, now) })).filter((p) => p.at.getTime() > now.getTime());
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Values for <input type="date"> and <input type="time"> in local time. */
export function toInputs(d: Date): { date: string; time: string } {
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** The local date and time inputs as a Date; null when either is missing or malformed. */
export function fromInputs(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const at = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  return Number.isNaN(at.getTime()) ? null : at;
}

/** The default for "Pick date & time": tomorrow at the configured hour. */
export function pickDefault(now: Date): Date {
  const at = new Date(now);
  at.setDate(at.getDate() + 1);
  at.setHours(config.pickDefaultHour, 0, 0, 0);
  return at;
}

/** Short chip text, e.g. "Today, 8:00 PM", "Tomorrow, 8:00 AM", "Dec 28, 8:00 AM". */
export function chipText(iso: string, now: Date): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(at) - day(now)) / 86_400_000);
  const fill = (tpl: string, date = '') => tpl.replace('{time}', time).replace('{date}', date);
  if (diff === 0) return fill(config.text.today);
  if (diff === 1) return fill(config.text.tomorrow);
  const date = at.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(at.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  });
  return fill(config.text.other, date);
}

/** Past reminders show struck through on the chip, as an overdue cue. */
export const isPast = (iso: string, now: Date) => Date.parse(iso) <= now.getTime();
