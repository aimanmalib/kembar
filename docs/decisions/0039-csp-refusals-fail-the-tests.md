# 0039: Anything the content policy refuses fails the tests

Status: accepted (2026-12-25)

## Context

A review of the live site in WebKit reported two console errors: "Refused to
apply a stylesheet … Content Security Policy". The suspects were the scroll lock
inside Radix, which adds a `<style>`, and the date field of the reminder picker.

Measured on the live site with a `securitypolicyviolation` listener, in Chromium
at 1440 px, WebKit as iPhone 13 and WebKit at 1440 px: opening a note with a
reminder, its picker, the date form, both of its fields and the settings menu
gives no refusal. Each `page.screenshot()` in WebKit gives one. Playwright adds
`<style>body {}</style>` to the page before every WebKit screenshot
(`inPagePrepareForScreenshots`, for engines where
`shouldToggleStyleSheetToSyncAnimations` is true). Its options do not turn this
off: `caret: 'initial'` gives the same refusal. A visitor's browser never does it.

## Decision

1. The app is not changed for this, and the policy is not loosened. A hash for
   the tool's style would allow a style the app does not use.
2. The console guard also listens for `securitypolicyviolation` on every page of
   every browser test, and reports the directive and what was refused.
3. A kit screenshot excuses one refusal (one browser message and one event). It
   used to excuse every such message while it ran, which could hide one of ours.
4. `e2e/csp.spec.ts` opens the reminder note, the picker, the date form and the
   settings menu in both engines, and also checks that no `<style>` is present.

## Consequences

- A Radix menu switched to modal fails `e2e/csp.spec.ts`.
- Someone who takes WebKit screenshots with Playwright still sees one refusal per
  screenshot in the console. Read the console before the screenshot.
