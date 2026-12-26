# 0045: Check the deployed site with the same browser tests

Status: accepted (2026-12-25). Extends ADR 0004.

## Context

The browser tests run against a local preview of the build. The headers a
visitor gets come from nginx and the proxy in front of it, and after a deploy
the old version can still be the one that answers. Until now this was checked by
scripts written for one deploy and not kept in the repository.

## Decision

1. `npm run hidup` runs a chosen part of the browser tests against the deployed
   site, in Chromium at 1440 px and WebKit as an iPhone 13. The list is in
   `alat/hidup/config.json`: the About page and its checks, unknown addresses,
   undo from the grid, a drag while the list changes, and a reload without a connection. They are the same test
   files, with the same console and CSP guard, not copies.
2. `alat/hidup/live.spec.ts` adds what a preview cannot show: `/sw.js` arrives as
   JavaScript with `no-store`, and the help lists as many shortcuts as the README
   says.
3. The address must be on the list of our own hosts. Any other host is refused,
   so the tool cannot be pointed at the product we study
   ([ADR 0002](0002-clean-room.md)).
4. The tests that build and serve several versions are left out: they start their
   own server and say nothing about the deployed one.
5. These runs are not counted in `laporan/gerbang.json`. The numbers in the
   README stay those of the full local run.

## Undo

Delete `alat/hidup/`, `tests/alat/hidup.test.ts` and the `hidup` script. The
site itself does not depend on them.
