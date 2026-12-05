# 0001 — Stack

Status: accepted (2026-12-05)

## Context

The rehearsal must rebuild Google Keep web in 72 hours with pixel-level
fidelity, and the finale repeats the same workflow on an unknown target.
Judges read the source (clean-room code and reliability are scored). The event
allows UI primitive libraries but every component and stylesheet must be our
own.

## Decision

- Vite 8 + React 19 + TypeScript with `strict` and `noUncheckedIndexedAccess`.
- TypeScript 7 (the current stable release that the Vite template ships).
- CSS Modules + custom properties in `src/styles/tokens.css`. No Tailwind: token
  values come straight from measurements, and diffs stay readable.
- Radix UI unstyled primitives (Dialog, DropdownMenu, Popover, Tooltip,
  Checkbox) for accessible behaviour only.
- Zustand plus our own operation log for undo/redo; IndexedDB via `idb`;
  BroadcastChannel to sync tabs; `motion` for springs and FLIP layout with
  `prefers-reduced-motion`; React Router for history routes.
- Vitest for store logic; Playwright + `@axe-core/playwright` for e2e, run on
  Chromium at 1440×900 and WebKit with the iPhone 13 profile.
- Node 22. Exact versions are locked by `package-lock.json`.

## Not chosen

- ESLint: `typescript-eslint` does not support TypeScript 7 yet, and the Vite
  template now ships oxlint instead. Strict type checking is the code gate for
  now. Revisit if lint rules catch real bugs that `tsc` misses.

## Consequences

- `npm run typecheck && npm test` is the fast local gate; the full gate
  (`scripts/gerbang-ujian.sh`) also builds and runs e2e in both browsers.
- Undo: pin TypeScript 6.0 and add ESLint if TS 7 tooling blocks something.
