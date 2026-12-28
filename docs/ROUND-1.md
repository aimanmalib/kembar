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

My rehearsal for this event, rebuilt from the text of Google Keep's public help pages. Open /about and press Run the checks here: your browser makes 2,000 random changes, then undoes them all. 477 unit and 311 browser tests pass. It works offline after one visit. No sign-in. Press ? for shortcuts.

### Kekal, a warranty that outlives the shop

Live deployed app: https://kekal.sasateguh.com

1st in Malaysia and 7th of 551 ranked projects at the Dev3pack Global Hackathon, November 2026: app.dev3pack.xyz/hackathon/leaderboard. A warranty that pays the buyer if the shop goes silent. The live demo needs no wallet and no sign-up. Public repo with CI: github.com/aimanmalib/kekal

### Kawal, see what a transaction does before you sign

Live deployed app: https://kawal.sasateguh.com

Best Student Team at QIE Mainnet Hackathon 3.0. Paste a transaction and Kawal runs it on a copy of the chain, then says in plain words what it would do. No wallet needed. Repo with CI: github.com/aimanmalib/kawal. Terkini won the Tavily track at Global AI Hackathon: aimanmalib.github.io/terkini

## Architecture

### VISUAL SYSTEM, DESIGN TOKENS & RESPONSIVE PLAN (DESKTOP → 390PX)

Reference: Google Keep on the web. I rebuilt it as Kembar from the text of its public help pages, with offline use and self-checks at /about. Six behaviours shape the product:
1. Quick capture of a note, a checklist or a picture.
2. An editor that opens from the card and returns to it.
3. A masonry grid, pinned notes first, or a single list.
4. Labels, and search by text, type, label or colour.
5. Archive and trash with undo. Delete forever asks first.
6. Reminders with their own view.

Frame. A 64 px header, a 280 px drawer that folds to an 80 px icon rail, a 600 px composer, then the grid.

Grid. Cards are 240 px wide with a 16 px gap. A pure function with unit tests puts each card in the shortest column so far. CSS columns would send Tab down a whole column before the next. Cards stay in note order in the page, so Tab and screen readers follow the notes.

Breakpoints.
- 1440 px: open drawer, four columns.
- 1024 px: icon rail, three columns. 768 px: two.
- 600 px and below: two narrower columns with an 8 px gap, a drawer that slides over the page, and a full-screen editor with its toolbar at the bottom. Tests check 390 and 320 px for sideways scrolling.

Tokens. One CSS file holds every size, colour, font, shadow and duration: 136 custom properties. These are starting values: in the finale a measurement replaces each one, on one line. Corners: cards 8 px, chips 12 px.  
Surfaces, light and dark: page #ffffff and #202124, quiet text #5f6368 and #9aa0a6, focus #1a73e8 and #8ab4f8. Text on all twelve note colours is checked for 4.5:1 contrast in both.

Type. Six sizes: 22/28 editor title, 16/24 card titles and search, 14/20 body and menus, 13/16 filters, 12/16 chips, 11/16 section labels. Weights 400 and 500.

Depth. Four shadow tokens: resting, hover, dragged and dialog.

Motion. The editor opens from its card in 250 ms and closes in 200. Cards glide to new slots in 220 ms. With reduced motion these are 0 and the editor cross-fades.

Measuring. I practised on two open-source apps. I rebuilt one Memos screen from pictures in 32 minutes: 99.26 % of edges (outlines of text, icons and boxes) match to the pixel at 1440 px and 99.30 % at 390 px, with Lucide icons. A second drill rebuilt one Kanban screen from pictures in 25 minutes: 98.86 % of edges match at 1440 px and 99.51 % at 390 px. In the finale I take captures by hand in the first two hours, measure tokens before any screen is built, and compare at 1440, 1024, 768 and 390 px.

### COMPONENT TREE, STATE PERSISTENCE & KEYBOARD SHORTCUTS

Component tree. The names are the modules in src/. The "Show the parts" button on /about labels them in the app.  
App
- Header: menu button, SearchBox, view switch, SettingsMenu
- Drawer: Notes, Reminders, labels, Archive, Trash
- NotesPage, one per route
  - Composer
  - NoteGrid, placed by a pure masonry function
    - NoteCard: text or checklist, chips, CardTools
  - NoteEditor in a native dialog, opened from a card
- SelectionBar, ShortcutHelp, Toast, SaveAlert

Routes: /, /reminders, /archive, /trash, /label/:name, /search?q= and /about. An open note adds ?note=:id. Reload and Back work on each.

Data model.  
Note { id, title, body: text | checklist items, pinned, archived, trashedAt, color, labelIds, images, reminder, repeat, order, createdAt, updatedAt }  
Label { id, name }  
Picture bytes are stored apart from the note.

Where state lives.
- Notes and labels: one Zustand store, one snapshot.
- View, search text and filters: the address.
- Theme and layout: localStorage, read before the first render.
- An open draft: the editor, with its own undo history.

Search. Results change as you type. Type, label and colour filters narrow them, and one pure function does the matching.

Changes. Every change is one operation: create, update (with before and after), delete, labels or a batch. One pure function applies it and another inverts it, so moving ten notes to Trash is one undo step. I log operations, not snapshots: restoring a snapshot would lose what another tab has saved.

Storage. Notes and the operation log go in one IndexedDB transaction. The schema is at version 4 and upgrades step by step. If IndexedDB cannot open, the app runs from memory and says so.

Two tabs. After a write, a BroadcastChannel message tells other tabs to read storage again. An open editor writes only the fields it changed, so a title from one tab and a text from another are both kept. In the same field the last write wins. Undo leaves alone what another tab changed since, and says so. If that tab undoes too, the field returns to the last value nobody has undone.

Keyboard. The 26 shortcuts are one data file, read by the key handler and by the help dialog.
- Grid: J and K move, Shift+J and Shift+K reorder, E archives, F pins, X selects, / searches, ? opens help.
- Editor: Escape or Ctrl+Enter finishes.
- Global keys pause while you type or a dialog is open.

One card per grid is in the Tab order, and closing the editor returns focus to its card.

### HARDEST WORKFLOW, EDGE CASES & VERIFICATION PLAN

Hardest: reordering a card in a masonry grid. One move shifts the others, so layout, order, focus and motion change. My first version read the drop target from cards still gliding, and a note jumped back. The target now comes from where cards rest. Later, a note saved during a drag shifted positions and the wrong card moved. A drag now follows the note's id. Every state and its test: docs/HARDEST-WORKFLOW.md.

See it at kembar.sasateguh.com/two-tabs: undo takes back only what is still mine.
1. Left: colour Groceries, Ideas and Quotes yellow.
2. Right: rename Ideas to Weekend ideas, and colour Quotes green.
3. Left: undo. The yellow goes, the new title stays, and Quotes stays green.
4. Right: undo too. Quotes gets its first colour back, not the yellow that Left took back.

My first rule got that wrong. Now each field knows which step wrote it.

Edge cases:
- Loading: skeleton cards while storage opens.
- Empty: each view says why, like "No notes with this label yet".
- Errors: a duplicate label name is refused under its field. If a write fails, an alert offers Try again.
- Drafts: a reload keeps all but the last 0.4 seconds, longer on a busy machine.
- Offline: after one visit the app opens and saves without a connection.
- Reduced motion: the editor cross-fades and nothing slides.
- Focus rings: 2 px on every card, button and link.

Verification. 477 unit tests and 311 browser tests pass: 180 in Chromium at 1440 px and 131 in WebKit as iPhone 13. Any console error fails them. No serious or critical axe findings in 77 views. Run the core checks at kembar.sasateguh.com/about.

Roles. I am solo: every block is craft and logic, then QA, with three nights of sleep.
- 0 to 6 h. Craft: captures by hand, tokens, layout. Logic: routes and types. Done when the labelled URL is live and matches the captures.
- 6 to 24 h. Logic: operations, store, storage. Craft: core screens. Done when the core flow survives a reload.
- 24 to 48 h. Logic: undo, shortcuts, errors. Craft: motion, empty states. Done when every core flow works from the keyboard.
- 48 to 60 h. QA: side by side with the captures. Done at 0 console errors and 0 serious axe findings. Then a freeze.
- 60 to 70 h: fixes, setup guide, video. 2 h spare.

If behind, I cut settings first.

Finishing on a clock. Terkini: 74 commits in 19 hours, and it won its track. Kekal came 1st in Malaysia. Kawal was Best Student Team.  
GitHub: github.com/aimanmalib  
Portfolio: aimanmalib.com/en/work

## Stack and AI tools

### PRIMARY STACK FOR THE 72-HOUR FINALE

React 19, TypeScript (strict), Vite, CSS Modules with tokens, Radix UI, Zustand, IndexedDB (idb), React Router, Vitest, Playwright; Docker and nginx deploy

### AI TOOLS PLAN & DISCLOSURE

Tool: Claude Code, running Claude Opus 5.5 and Claude Opus 5.6. A Claude Fable model drafted the first project brief.

What I do. I set the scope and decide what to cut. In the finale I capture the target by hand.

What it does. It writes the code, tests, docs and commits, one slice at a time from a written plan. A slice is accepted only after type checks, unit tests and browser tests pass in Chromium and WebKit. A separate agent session then reviews it. In the rehearsal that review rejected four slices.

What it read. In the rehearsal it read Google's public help pages as text, through web search.

What no tool does. No AI tool or automated browser opens the target product, and nothing is downloaded from it.

In the finale I plan to work the same way. If a tool or model changes, the final submission will say so.
