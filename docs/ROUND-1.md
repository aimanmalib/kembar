# Round 1 dossier

The written answers of this entry's Round 1 dossier for Clone Hackathon (haX.baby),
under the form's own questions. The profile, portfolio and repository links are left out.
The table of states that the hardest workflow names is [docs/HARDEST-WORKFLOW.md](HARDEST-WORKFLOW.md).

## Entry

### IDEA / REPLICATION PROPOSAL TITLE

Notes workspace, rebuilt clean-room: a study of Google Keep's grid, editor, undo and keyboard shortcuts

### FLAGSHIP REFERENCE SOFTWARE STUDIED

Google Keep (web): notes, checklists, labels, search, reminders, archive and trash

### ENGINEERING FOCUS

React and TypeScript interfaces, state and storage, keyboard access, browser tests

## Shipped proof

The question under each project: WHAT DOES THIS PROVE?

### Kembar, a notes workspace

Live deployed app: https://kembar.sasateguh.com/?dossier

My rehearsal for this event, rebuilt from the text of Google Keep's public help pages. Open /about and press Run the checks here: your browser makes 2,000 random changes, then undoes them all. 599 unit and 469 browser tests pass. It works offline after one visit. No sign-in. Press ? for shortcuts.

### Kekal, a warranty that outlives the shop

Live deployed app: https://kekal.sasateguh.com

A warranty that pays the buyer if the shop goes silent. No wallet, no sign-up. 1st in Malaysia and 7th of 551 ranked projects, Dev3pack Global Hackathon 2026: app.dev3pack.xyz/hackathon/leaderboard. Contract tests in CI, browser tests in Chromium and as iPhone 13: github.com/aimanmalib/kekal

### Kawal, see what a transaction does before you sign

Live deployed app: https://kawal.sasateguh.com

Best Student Team at QIE Mainnet Hackathon 3.0 (hackathon.qie.digital). Paste a transaction: Kawal runs it on a copy of the chain, then says what it would do. No wallet needed. 755 tests: github.com/aimanmalib/kawal. Terkini won the Tavily track at Global AI Hackathon: aimanmalib.github.io/terkini

## Architecture

### VISUAL SYSTEM, DESIGN TOKENS & RESPONSIVE PLAN (DESKTOP → 390PX)

Reference: Google Keep on the web. Kembar rebuilds it from its public help pages, with offline use and self-checks at /about. Six behaviours shape the product:
1. Quick capture of a note, a checklist or a picture.
2. An editor that opens from the card and returns to it.
3. A masonry grid, pinned notes first, or a single list.
4. Labels, and search by text, type, label or colour.
5. Archive and trash with undo. Delete forever asks first.
6. Reminders in their own view.

Frame. A 64 px header, a 280 px drawer that folds to an 80 px icon rail, a 600 px composer, then the grid.

Sizes are measured. The Chrome Web Store shows Google's app in four screenshots. 22 desktop sizes here are within 1 px of theirs: docs/KEEP-MEASURED.md. None shows a phone: those sizes are my estimates.

Grid. Cards are 240 px wide, 16 px apart. A pure, unit-tested function puts each card in the shortest column. CSS columns would run notes down, not across. The page keeps note order for J, K and screen readers.

Breakpoints.
- 1440 px: open drawer, four columns.
- 1024 px: icon rail, three columns. 768 px: two.
- 600 px and below: two narrower columns with an 8 px gap, a drawer over the page, and a full-screen editor with its toolbar at the bottom. Tests check 390 and 320 px for sideways scrolling.

Tokens. One CSS file holds every size, colour, font, shadow and duration: 152 custom properties. Colours follow Google's public palette.  
Surfaces, light and dark: page #ffffff and #202124, quiet text #5f6368 and #9aa0a6, focus #1a73e8 and #8ab4f8. Text on all twelve note colours has 4.5:1 contrast in both.

Type. Six sizes: 22/28 editor title, 16/24 card titles and search, 14/20 body, 13/16 filters, 12/16 chips, 11/16 section labels.

Depth. Four shadow tokens: resting, hover, dragged, dialog.

Motion. The editor opens from its card in 250 ms and closes in 200. Cards glide to new slots in 220 ms. With reduced motion nothing slides.

Measuring. Two timed drills with Claude Code on open-source apps, source unopened. One Memos screen, rebuilt from pictures in 32 minutes: 99.26 % of edges (outlines of text, icons and boxes; a blank page gets 0 %) match at 1440 px and 99.30 % at 390 px, with Lucide icons. A second drill rebuilt one Kanban screen from pictures in 25 minutes: 98.86 % of edges at 1440 px and 99.51 % at 390 px.  
See both beside the originals: kembar.sasateguh.com/drill  
In the finale: captures by hand, then tokens, then screens, compared at four widths.

### COMPONENT TREE, STATE PERSISTENCE & KEYBOARD SHORTCUTS

Component tree. The names are the modules in src/. "Show the parts" on /about labels them.  
App
- Header: menu button, SearchBox, view switch, SettingsMenu
- Drawer: Notes, Reminders, labels, Archive, Trash
- NotesPage, one per route
  - Composer
  - NoteGrid
    - NoteCard: text or checklist, chips, CardTools
  - NoteEditor in a native dialog, opened from a card
    - ColorPicker, ReminderPicker
    - MoreMenu with LabelPicker
- SelectionBar, ShortcutHelp, Toast, SaveAlert

Shared: Modal, IconButton, Icon  
Routes: /, /reminders, /archive, /trash, /label/:name, /search?q= and /about. An open note adds ?note=:id. Reload and Back work on each.

Data model.  
Note { id, title, body: text | checklist items, pinned, archived, trashedAt, color, labelIds, images, reminder, repeat, order, createdAt, updatedAt }  
Label { id, name }  
Operation: create(note) | update(id, before, after) | delete(note) | labels(before, after) | batch(operations)  
LogEntry { at, operation }  
Marks { field: operation }: the last operation to write each field  
Pictures are stored apart from notes.

Where state lives.
- Notes and labels: one Zustand store. App passes them down as props.
- View, search, filters: the address.
- Theme and layout: localStorage.
- An open draft: the editor, with its own undo history.

Search. One pure function matches text, type, label and colour.

Every change is one operation: key or click > apply() > store > screen > one IndexedDB transaction (notes, log) > BroadcastChannel > other tabs reread. invert() runs it back, so ten notes moved to Trash are one undo step. I log operations, not snapshots: restoring a snapshot would lose what another tab saved.

Reload. Undo steps and marks wait in the tab's sessionStorage, so Ctrl+Z still works. If IndexedDB cannot open, the app runs from memory and says so. The schema is at version 4 and upgrades in steps.

Two tabs. An open editor writes only the fields it changed, so one tab's title and another's text both stay. In the same field the last write wins. Undo leaves alone what another tab changed since, and says so.

Keyboard. The 26 shortcuts are one data file, read by the key handler and the help dialog.
- Grid: J and K move, Shift+J and Shift+K reorder, E archives, F pins, X selects, / searches, ? opens help.
- Editor: Escape or Ctrl+Enter finishes.
- Global keys pause while you type or a dialog is open.

One card per grid is in the Tab order. The editor returns focus to its card.

### HARDEST WORKFLOW, EDGE CASES & VERIFICATION PLAN

Hardest: reordering a card in a masonry grid. One move changes layout, order, focus and motion. My first version read the drop target from cards still gliding, and a note jumped back. The target now comes from where cards rest. Later, a note saved during a drag moved the wrong card, so a drag now follows the note's id. Every state and its test: docs/HARDEST-WORKFLOW.md.

At kembar.sasateguh.com/two-tabs, undo takes back only what is still mine.
1. Left: colour Groceries, Ideas and Quotes yellow.
2. Right: rename Ideas, and colour Quotes green.
3. Left: undo. The yellow goes. The new title and the green stay.
4. Right: undo. Quotes gets its first colour back, not yellow: Left already undid the yellow.

Edge cases (all 80 with tests: docs/EDGE-CASES.md; four live: kembar.sasateguh.com/?case=slow):
- Loading: skeleton cards where the notes will be.
- Empty: each view says why, like "No notes with this label yet".
- Errors: a duplicate label name is refused under its field. If a write fails, an alert offers Try again.
- Drafts: a reload keeps all but the last 0.4 seconds, longer on a busy machine.
- Offline: after one visit it opens and saves without a connection.
- Reduced motion: the editor cross-fades and nothing slides.
- Focus rings: 2 px on every card, button and link.

Verification. 599 unit tests and 469 browser tests pass: 262 in Chromium at 1440 px and 207 in WebKit as iPhone 13. Any console error fails them. axe finds nothing serious or critical in 101 views. Run the core checks yourself: kembar.sasateguh.com/about.

Roles. I am solo: each block has craft and logic, then QA, with three nights of sleep at 6, 30 and 54 h.
- 0 to 6 h. Craft: captures by hand, tokens, layout. Logic: routes, types. Done when the live layout matches my captures.
- 6 to 24 h. Logic: operations, store, storage. Craft: core screens. Done when the core flow survives a reload.
- 24 to 48 h. Logic: undo, shortcuts, errors. Craft: motion, empty states. Done when every core flow works from the keyboard.
- 48 to 60 h. QA: side by side, 0 console errors, 0 serious axe findings. Freeze.
- 60 to 70 h: fixes, setup guide, video. If behind, I cut settings first.

If the finale app has several users, each operation names its author. For a canvas, one SVG layer replaces the grid.

Finishing on a clock. Terkini: 74 commits in 19 hours.  
In other people's code: 29 merged pull requests in 11 projects, among them Hermes Agent, Headroom and LanceDB (docs/PROOF.md).

## Stack and AI tools

### PRIMARY STACK FOR THE 72-HOUR FINALE

React 19, strict TypeScript, Vite, React Router, CSS Modules, Radix UI, Zustand, IndexedDB, Vitest, Playwright. No backend. Docker and nginx deploy static files

### AI TOOLS PLAN & DISCLOSURE

Tool: Claude Code, running Claude Opus 5.5 and Claude Opus 5.6. A Claude Fable model drafted the first project brief.

What I do. I set the scope and decide what to cut. In the finale I capture the target by hand.

What it does. It writes the code, tests, docs and commits, one slice at a time from a written plan. A slice is accepted only after type checks, unit tests and browser tests pass in Chromium and WebKit. A separate agent session then reviews it. In the rehearsal that review rejected four slices. NOTES.md maps the modules and answers ten questions about why they work as they do.

What it read. In the rehearsal it read Google's public help pages as text, through web search, and measured four screenshots on Google's Chrome Web Store page.

What no tool does. No AI tool or automated browser opens the target product. None of its code, CSS or images is in the repo.

In the finale I plan to work the same way. If a tool or model changes, the final submission will say so.
