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

Live deployed app: https://kembar.sasateguh.com

My rehearsal for this event: a notes app built from an empty folder. Open /about and press Run the checks here: your browser makes 2,000 random changes, then undoes them all. 396 unit tests and 289 browser tests pass. It works offline after one visit and needs no sign-in. Press ? for the shortcuts.

### Kekal, a warranty that outlives the shop

Live deployed app: https://kekal.sasateguh.com

1st in Malaysia and 7th of 551 ranked projects at the Dev3pack Global Hackathon, November 2026: app.dev3pack.xyz/hackathon/leaderboard. A warranty that pays the buyer if the shop goes silent. The live demo needs no wallet and no sign-up. Public repo with CI: github.com/aimanmalib/kekal

### Rangka, one skeleton for two school apps

Live deployed app: https://tempah-rangka.sasateguh.com/en/masuk?demo=1

Choose Try as admin, then press X: the app labels the shared parts it is built from. One skeleton, two school apps: room booking and attendance. No sign-up. Public repo with CI: github.com/aimanmalib/rangka. I also run a closed-source booking product: kolej.demo.sistemtempahan.my

## Architecture

### VISUAL SYSTEM, DESIGN TOKENS & RESPONSIVE PLAN (DESKTOP → 390PX)

The rehearsal was built from the text of Google Keep's public help pages. The 72-hour window started from a labelled shell with demo notes. Work went on after it: offline use, undo from the grid, a tablet layout and an /about page came later. Six behaviours shape the product:
1. Quick capture of a note, a checklist or a picture.
2. An editor that opens from the card and returns to it.
3. A masonry grid, pinned notes first, or a single list.
4. Labels, and search by text, type, label or colour.
5. Archive and trash with undo. Delete forever asks first.
6. Reminders with their own view.

Frame. A 64 px header, a 280 px drawer that folds to an 80 px icon rail, a 600 px composer, then the grid.

Grid. Cards are 240 px wide with a 16 px gap. Each card goes into the shortest column so far. The column count is computed from the container width, and placement is a pure function with unit tests. In the page the cards stay in note order, so Tab and screen readers follow the notes, not the columns.

Breakpoints. 1440 px holds the drawer and four columns. With the icon rail, 1024 px holds three and 768 px two. At 600 px and below there are two narrower columns with an 8 px gap, a drawer that slides over the page, and a full-screen editor with its toolbar at the bottom. On touch screens the editor carries the tools that cards show on hover. Tests check 390 and 320 px for sideways scrolling.

Tokens. One CSS file holds every size, colour, font, shadow and duration: 136 custom properties, with light and dark values. A new measurement changes one line. Twelve note colours are checked for 4.5:1 text contrast in both themes.

Type. Six sizes, 22 to 11 px: 22/28 for the editor title, 16/24 for card titles and search, 14/20 for body text and menus, 13/16 for search filters, 12/16 for chips, 11/16 for section labels. Two weights, 400 and 500.

Depth. Four shadow tokens: a resting surface, hover, a card being dragged, and dialogs.

Motion. The editor opens from its card in 250 ms and closes in 200. Cards glide to new slots in 220 ms. With reduced motion these are 0 and the editor cross-fades.

The rehearsal had no pictures of the target, so its sizes are estimates. In the finale I take captures by hand in the first two hours, measure the tokens from them before any screen is built, and compare my build with them on an 8 px grid at 1440, 1024, 768 and 390 px.

### COMPONENT TREE, STATE PERSISTENCE & KEYBOARD SHORTCUTS

Component tree. The names are the modules in src/. On kembar.sasateguh.com/about, Show the parts labels them on the running app.  
App
- Header: menu button, SearchBox, view switch, SettingsMenu
- Drawer: Notes, Reminders, labels, Archive, Trash
- Routed page
  - Composer
  - NoteGrid, placed by a pure masonry function
    - NoteCard: text or checklist, chips, CardTools
- NoteEditor in a native dialog, opened from a card
- SelectionBar, ShortcutHelp, Toast, SaveAlert

Routes: /, /reminders, /archive, /trash, /label/:name, /search?q= and /about. Reload and Back work on each.

Data model.  
Note { id, title, body: text | checklist items, pinned, archived, trashedAt, color, labelIds, images, reminder, repeat, order, createdAt, updatedAt }  
Label { id, name }  
Picture bytes are stored apart from the note.

Where state lives.
- Notes and labels: one Zustand store holding one snapshot.
- View, search text and filters: the address.
- Theme and layout: localStorage, read before the first render.
- An open draft: local to the editor, with its own undo history.

Search. Results change with each letter. Type, label and colour filters narrow them, and one pure function does the matching.

Changes. Every change is one operation: create, update (with before and after), delete, labels or a batch. One pure function applies it and another inverts it. Undo, bulk actions and the stored log share that path, so moving ten notes to Trash is one undo step.

Storage. Notes and the operation log are written in one IndexedDB transaction. The schema is at version 4 and upgrades step by step, so notes from an older build survive. After a write, a BroadcastChannel message tells other tabs to read storage again. The last write wins per note. If IndexedDB cannot open, the app runs from memory and says so.

Keyboard. The 26 shortcuts are one data file, read by the key handler and by the help dialog.
- Grid: J and K move between notes, Shift+J and Shift+K reorder, E archives, F pins, X selects, / searches, ? opens help. Ctrl+Z undoes there too.
- Editor: Escape or Ctrl+Enter finishes. Ctrl+Z and Ctrl+Shift+Z undo and redo.
- Text fields: global keys are ignored, also while a dialog is open or an input method composes a character.

One card per grid is in the Tab order, focus shows a ring, and closing the editor returns focus to its card.

If the target needs accounts or shared data, I add a small API behind the same storage interface.

### HARDEST WORKFLOW, EDGE CASES & VERIFICATION PLAN

Hardest: reordering a card in a masonry grid. Heights differ, so one move shifts the others, and layout, stored order, focus and motion change together. My first version read the drop target from cards that were still gliding, and a note jumped back. The target now comes from where cards rest. A later review found that a note saved during the drag shifted every position, and the wrong card moved. A drag now follows the note's id.

States of a drag (each names its test in docs/HARDEST-WORKFLOW.md):
- Pressed: a mouse starts dragging after 6 px. A finger holds for 500 ms first, so a swipe still scrolls.
- Dragging: the order changes once per slot crossed.
- Dropped: one move, one undo step.
- Cancelled by Escape, a second finger or a lost pointer: every card goes back.

Shift+J and Shift+K make the same move from the keyboard.

Edge cases:
- Loading: a skeleton while storage opens.
- Empty: every view has its own message.
- Inline errors: a duplicate label name is refused under its field.
- Storage: a banner when IndexedDB is blocked. When a write is refused, the change stays on screen and an alert offers Try again.
- Drafts: a reload keeps all but about the last 0.4 seconds.
- Offline: after one visit the app opens and saves without a connection.
- Reduced motion: the editor cross-fades and nothing slides.

Verification. 396 unit tests and 289 browser tests pass: 169 in Chromium at 1440 px, 120 in WebKit as iPhone 13. Any console error fails them. No serious or critical axe findings in 77 views. You can rerun the core checks at kembar.sasateguh.com/about.

72-hour plan, with three nights of sleep in it:
- 0 to 6 h: captures by hand, checklist, labelled live URL, tokens and layout.
- 6 to 24 h: core flows and storage, clickable end to end.
- 24 to 48 h: undo, shortcuts, motion, empty and error states.
- 48 to 60 h: side-by-side polish, then feature freeze.
- 60 to 70 h: fixes, setup guide, video. The last 2 h are spare.

If I fall behind, settings and secondary views go first.

Roles. I am solo, so the split is by pass: layout, then state, then QA with a second review on the live site.

Finishing on a clock. Terkini took two days and won the Tavily track of the Global AI Hackathon. Kekal came 1st in Malaysia, 7th overall, at the Dev3pack Global Hackathon. Kawal was Best Student Team at QIE Mainnet Hackathon 3.0.

GitHub: github.com/aimanmalib  
Portfolio: aimanmalib.com/en/work

## Stack and AI tools

### PRIMARY STACK FOR THE 72-HOUR FINALE

React 19, TypeScript (strict), Vite, CSS Modules with tokens, Radix UI, Zustand, IndexedDB (idb), React Router, Vitest, Playwright; Docker and nginx deploy

### AI TOOLS PLAN & DISCLOSURE

Tool: Claude Code, running Claude Opus 5.5 and Claude Opus 5.6. A Claude Fable model drafted the first project brief.

What it does. It writes the code, tests, docs and commits, one slice at a time from a written plan. A slice is accepted only after type checks, unit tests and browser tests pass in Chromium and WebKit. A separate agent session then reviews it. In the rehearsal that review rejected four slices.

What I do. I set the scope and decide what to cut. In the finale I capture the target by hand.

What it read. In the rehearsal it read Google's public help pages as text, through web search.

What no tool does. No AI tool or automated browser opens the target product, and nothing is downloaded from it.

In the finale I plan to work the same way. If a tool or model changes, the final submission will say so.
