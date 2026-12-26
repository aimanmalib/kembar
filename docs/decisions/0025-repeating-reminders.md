# 0025: Repeating reminders

Status: accepted (2026-12-22). Replaces the "repeat is not built" part of
[ADR 0013](0013-select-remind-copy.md) point 3.

## Context

The "Pick date & time" form showed a Repeat row that did nothing. The help page
on reminders (H05) says a recurrence is chosen there, next to date and time.

## Decision

1. Repeat is a native select in the form: Does not repeat, Daily, Weekly,
   Monthly, Yearly. The choices and their steps are in `src/data/reminders.json`.
   The presets (Later today, Tomorrow, Next week) set a reminder that happens once.
2. The note keeps the first time and an optional `repeat`. The next time is worked
   out when the chip is drawn, so nothing is rewritten as time passes and two tabs
   cannot disagree. Records without the field happen once: no database change.
3. Steps are counted from the first time in local time. The clock time survives a
   daylight saving change, and a monthly reminder on the 31st uses the last day of
   a shorter month, then returns to the 31st.
4. The chip shows the next time and how often ("Tomorrow, 8:00 AM, daily"). A
   repeating reminder is never past, so it is never struck through.
5. Setting, changing and removing it is one undo step, for one note or several. A
   copied note has no reminder, as before.
6. Saving the form unchanged keeps the first time. Changing anything starts the
   repeat again from the date shown.
7. The form was cut off inside the editor of a short note: the opening animation
   kept its last frame, and a held transform makes the dialog clip the panels
   inside it. The animation now ends when it finishes, which frees the reminder,
   colour and More panels. The e2e test checks both edges of the panel, because a
   click alone passes: the browser scrolls a clipped button into view.

## Consequences

- H05 does not list the choices. The four here, their wording and the chip text
  are ours, and none is a measured match. Custom rules (every 2 weeks, chosen
  weekdays, an end date) and place reminders are not built.
- There is still no system notification: the app has no server to send one.
- Rollback: an older build ignores `repeat` and shows the first time only.
