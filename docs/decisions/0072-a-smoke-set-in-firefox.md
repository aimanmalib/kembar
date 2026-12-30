# 0072: A smoke set in Firefox

Status: accepted (2026-12-30). Extends ADR 0004 and ADR 0039.

## Context

The browser tests ran in Chromium and WebKit only. Kembar was used in Firefox by hand,
so a change that broke it there would not have failed any test. Running the whole suite in a
third browser would make the gate about half as long again. Tests with a finger also cannot
run there, because Playwright does not emulate a phone in Firefox.

## Decision

1. A third Playwright project, `firefox-1440`, runs 13 spec files: the ones for the steps
   under "For judges" in the README, and `/about`. The list is `report.smoke` in
   `alat/gerbang/config.json`.
2. It runs in the full gate and in a CI job of its own.
3. `npm run laporan` counts it apart, as `smoke`. These tests repeat ones the suite already
   counts, so the number of browser tests stays the sum of Chromium and WebKit. A console
   or axe problem in Firefox does count, in C01 and C02.
4. Firefox warns "Layout was forced before the page was fully loaded" when something
   measures the page early. The messages named the test tool, axe, or a page that loads its copies in
   frames. The app's script runs after its style sheet, so no unstyled page shows.
   The console guard lets this one message through, in Firefox only, matched word for word.
   Any other warning still fails the test.
5. The check of the deployed site keeps its two browsers.

## Limits

- Some specs outside the list fail in Firefox because of how the test acts: held fingers,
  a made-up paste event, and the wording of a policy refusal. They are not in the smoke set.
- `seed.spec.ts` is not in the set either. When axe reads the page with the settings menu
  open and the demo is then reset, the Firefox process itself crashes (signal 11). The same
  steps without axe ran 42 times without a crash, so a visitor is not affected.

## Undo

Remove the project from `playwright.config.ts`, `report.smoke` and `browserNotices` from
the config, the CI job, and `firefox` from `scripts/gerbang-ujian.sh`.
