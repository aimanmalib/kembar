# 0002 — Clean-room protocol

Status: accepted (2026-12-05)

Corrected 2026-12-24: the rehearsal had no screenshots or recordings, and point 2 is wrong
about the help pages. A person did not read them by hand: the coding agent read
their text through web search tools. The pages are listed in
[the observation log](../OBSERVATION.md).

Corrected 2026-12-30: for the finale, points 1 and 2 change in one way. An AI tool
may also take screenshots of the target in a browser, unless the kickoff rules
forbid it. When they forbid it or are unclear, the owner takes them by hand.
Nothing else changes: no HTML, CSS, script, font or other asset of the target is
fetched or stored, and the README of the finale build says who took the screenshots.

## Context

Clone Hackathon rules disqualify automated scraping, downloaded target code
and hotlinked target assets. Whether automated screenshots are allowed has not
been answered by the organisers.

## Decision

1. No machine fetches HTML, CSS, JS, fonts, icons or any asset from the target,
   and no automated browser opens the target site. Our code never contacts it.
2. Observation = screenshots and screen recordings taken by hand by the owner,
   plus public help pages read by hand (robots respected, one load per page).
3. Reference captures live only in an ignored local folder. They are never
   committed, never copied into `src/`, `public/`, `docs/`, reports, the Docker
   image, the deck or the video.
4. Fonts: open-licensed fonts are self-hosted from official packages;
   proprietary fonts are replaced by the closest open font, and the difference
   is noted in the README. Icons: Material Symbols (Apache-2.0) from the
   official package, as a self-hosted SVG subset. The target's logo is not
   redrawn; we use the word mark "Kembar".
5. We do not read or reuse code from existing Keep clones or other entrants.
6. `docs/OBSERVATION.md` logs each capture ID, its date, what was measured and
   how.
7. Automated target screenshots would only be considered after a written
   answer from the organisers, and then only as screen images.

## Consequences

- The project gate rejects commits that track reference captures or that add
  code pointing at the target or at Google font hosts.
- Fidelity depends on the quality of manual captures; known limits are listed
  under Known gaps.
