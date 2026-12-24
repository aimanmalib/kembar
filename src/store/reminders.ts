// Reminder times (W12). Pure: the presets live in reminders.json and are
// resolved against `now` in local time. Reminders are stored as ISO strings;
// no system notification is ever shown (ADR 0013). A repeating reminder keeps its
// first time; the next one is worked out when shown, so nothing is rewritten.
import config from '../data/reminders.json';
import type { Note, Reminder } from './model.ts';

export type Preset = { id: string; label: string; at: Date };

type PresetRule = { id: string; label: string; hour: number; days?: number; weekday?: number };

type RepeatRule = { id: string; label: string; chip: string; days?: number; months?: number };

const repeatRule = (id: string | undefined): RepeatRule | undefined => (config.repeats as RepeatRule[]).find((r) => r.id === id);

/** The note's reminder with its repeat, or null when it has none. */
export const reminderOf = (note: Note): Reminder | null => (note.reminder === null ? null : { at: note.reminder, repeat: note.repeat });

/** `start` moved on by `count` steps in local time; a month too short for the day uses its last day. */
function step(start: Date, rule: RepeatRule, count: number): Date {
  const at = new Date(start);
  if (rule.months) {
    at.setDate(1);
    at.setMonth(at.getMonth() + count * rule.months);
    const last = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate();
    at.setDate(Math.min(start.getDate(), last));
  } else {
    at.setDate(at.getDate() + count * (rule.days ?? 1));
  }
  // Again from the start time: a clock change on the way must not shift it.
  at.setHours(start.getHours(), start.getMinutes(), 0, 0);
  return at;
}

/** When the reminder is next due: its own time, or for a repeating one that has passed, the first later repeat. */
export function dueAt({ at, repeat }: Reminder, now: Date): Date {
  const start = new Date(at);
  const rule = repeatRule(repeat);
  if (!rule || start.getTime() > now.getTime()) return start;
  const passed = rule.months
    ? ((now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth()) / rule.months
    : (now.getTime() - start.getTime()) / 86_400_000 / (rule.days ?? 1);
  let count = Math.max(1, Math.floor(passed) - 1);
  while (step(start, rule, count).getTime() <= now.getTime()) count += 1;
  return step(start, rule, count);
}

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

/** Short chip text, e.g. "Today, 8:00 PM", "Dec 28, 8:00 AM", "Tomorrow, 8:00 AM, weekly". */
export function chipText(reminder: Reminder, now: Date): string {
  const when = whenText(dueAt(reminder, now), now);
  const rule = repeatRule(reminder.repeat);
  return rule ? config.text.repeating.replace('{when}', when).replace('{repeat}', rule.chip) : when;
}

function whenText(at: Date, now: Date): string {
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

/** Past reminders show struck through on the chip, as an overdue cue; a repeating one is never past. */
export const isPast = (reminder: Reminder, now: Date) => dueAt(reminder, now).getTime() <= now.getTime();
