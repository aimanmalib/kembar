# Observation log (clean room)

What we looked at to rebuild Google Keep web, when, what we measured and how.
No reference image, page, stylesheet, script, font or icon from Google is stored
in this repository; this file is the only record. Method: [ADR 0002](decisions/0002-clean-room.md),
fallback used for this rehearsal: [ADR 0009](decisions/0009-rehearsal-fallback-references.md).

## Rehearsal clock

T0 = **2026-12-19 20:49 UTC** (start of the first rehearsal work session). The
72-hour mark is 2026-12-22 20:49 UTC; the `latihan-72j` tag is on the last
commit before it.

## Manual captures (planned set)

The plan was 31 hand-made captures from a clean Google account holding only the
demo content in `src/data/seed.json`: 24 desktop views, 5 views at 390 px and 2
recordings. They were not received by the fallback deadline (2026-12-12 23:59
MYT), and none has arrived since, so the rehearsal was built from public help pages
and nothing here was measured on a capture of our own. The measuring step was practised on two
other apps instead, a notes app and then a Kanban board: see the second part of
[VISUAL-DRILL.md](VISUAL-DRILL.md).

## Public help pages (read as text through web search)

The coding agent read these pages, not a person. Their text came back from web
search tools (Exa and Claude Code's own search; for H02 also Exa's page reader):
H01–H06 on 2026-12-19, H07–H09 on 2026-12-21, H10 and H11 on 2026-12-22. We used
text only: behaviour, labels and keyboard keys. No image on these pages was
downloaded, so they give **no pixel measurements**.

| ID | Page (Google Keep Help, Computer) | Used for | Parity items |
|---|---|---|---|
| H01 | Keyboard shortcuts for Google Keep — `/keep/answer/12862970` | Full PC + Mac table → `src/data/shortcuts.json` (Mac = PC with ⌘ for Ctrl) | M07, W11, W13 |
| H02 | How to use Google Keep — `/keep/answer/2888240` | "Take a note" composer, close to save | W01 |
| H03 | Archive notes & lists — `/keep/answer/6262765` | Archive / unarchive, delete via More, 7-day trash, Restore, Empty Trash, bulk archive via checkmark | W08, W09, W11 |
| H04 | Organize your notes — `/keep/answer/6191044` | Label picker ("Label note", create from search), Edit labels rename/delete, colour gallery, pin; up to 50 labels | W04, W05, W06 |
| H05 | Set up reminders for your notes — `/keep/answer/3187168` | "Remind me" → "Pick date & time" (time, date, recurrence), reminder chip, Reminders view | W12 |
| H06 | Use Google Keep with a screen reader — `/keep/answer/16914649` | View addresses (home, reminders, archive, trash, label/<name>), Tab order to More / Remind me / Restore / Unarchive, `f` pins a focused note, `#` trashes for 7 days, new note in a label view gets that label | W04, W06, W08, W09, W12, M08 |
| H07 | Create or edit a note — `/keep/answer/2888246` (read 2026-12-21) | Click a note to edit it, Undo / Redo in the editor, Done; notes found "from any device"; New list, drag Move, List item | W02, W03, W10, W14 |
| H08 | Make a list — `/keep/answer/6395451` (read 2026-12-21) | New list; More → Show checkboxes turns a note into a list; reorder by dragging Move; indent an item by dragging it right, never the first item (the text gives no number of levels, read again 2026-12-27; one level is our choice); a setting for where new items go | W02, W15 (checkboxes half) |
| H09 | Search for notes & lists — `/keep/answer/2888263` (read 2026-12-21) | Search bar; filter by type (reminders, URLs and more), label and colour; click a result to open it | W07 |
| H10 | Change list & sharing settings — `/keep/answer/6358550` (read 2026-12-22) | A Settings window with list behaviour (where new and checked items show), applied with Save | W02 |
| H11 | Take image notes — `/keep/answer/6395566` (read 2026-12-22) | "New note with image" and "Add image" choose a photo from the computer; more can be added; an image can be removed | none in the 46-item list |

## Screenshots on the Chrome Web Store

Read on 2026-12-30 by the coding agent: the four 1280 x 800 px pictures of Google
Keep on its Chrome Web Store page, `/detail/hmjkmjkepdijhoojdojkdfohbdgmmhki`. Used for
desktop sizes only, in [KEEP-MEASURED.md](KEEP-MEASURED.md). The pictures are not kept
in this repository. Pictures in Google's blog posts and on its product page were
looked at too and not used: they are drawings of the app, and no single scale fits them.

## Accuracy limits

- Visual items (V01–V15) and motion items (M01–M06, M09, M10) have **no
  reference** yet. Under the parity rule an item without a reference is not
  counted, so the parity score covers behaviour items backed by H01–H09 only.
- W15 stays uncounted: H08 documents Show checkboxes, but no official help
  text we read describes Make a copy, and we do not use unofficial guides.
- H05 says a recurrence is chosen in "Pick date & time" but does not list the
  choices, so the four we offer (daily, weekly, monthly, yearly) are ours.
- Read but not built: the Things / People search filters (H09), and the
  sharing and link preview settings (H10). The help text does not say which
  list settings are on by default, nor whether indented items move with the item
  above them; we keep both settings on and move one row at a time.
- Design tokens in `src/styles/tokens.css` stay provisional (`--shell-*`) until
  a measurable capture exists. Roboto stands in for the proprietary Google
  Sans ([ADR 0033](decisions/0033-self-hosted-roboto.md)); how close it is
  needs x-height and width measured on a capture.
- The dossier states these limits.
