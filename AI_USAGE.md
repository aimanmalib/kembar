# AI usage

This file lists the AI tools actually used to build this repository. It is
updated when a new tool or model is used; it is not a template.

| Tool | Model | Used for |
|---|---|---|
| Claude Code (Anthropic CLI agent) | A Claude Fable model | The first project brief, 2 December 2026, before any code |
| Claude Code (Anthropic CLI agent) | Claude Opus 5.5 (`claude-opus-5-5`) | Planning, scaffolding, writing code, tests, docs and commits |
| Claude Code (Anthropic CLI agent) | Claude Opus 5.6 (`claude-opus-5-6`) | Same work, from 2026-12-22 on |
| ElevenLabs text to speech | `eleven_v3`, a clone of the owner's own voice | Narration of an earlier practice film, which was never published. The film in this repository, `video/demo.mp4`, has no sound |

How it is used:

- The agent works in small slices from a written plan. Every slice must pass
  type checking, unit tests and browser tests (Chromium and WebKit, with a smaller set in Firefox) before it
  is accepted.
- In this rehearsal the agent never opened Google Keep with an automated browser,
  never downloaded its files, and never read other people's Keep clones. See
  [docs/decisions/0002-clean-room.md](docs/decisions/0002-clean-room.md).
- For the rehearsal the agent read eleven public Google Keep help pages as
  text, through web search tools (Exa and Claude Code's own search). No page
  or image from them is stored in this repository.
- The agent measured four screenshots of Keep that Google shows on its Chrome Web
  Store page ([docs/KEEP-MEASURED.md](docs/KEEP-MEASURED.md)). The pictures stay off
  git.
- In the finale the target is studied from screenshots only. The owner takes them
  by hand, or an AI tool takes them in a browser unless the kickoff rules forbid
  it. That build's AI_USAGE.md says which. The pictures stay off git, and nothing
  else of the target is saved.

The Opus rows come from the agent's session logs. The Fable row comes from the settings of the planning step. One early commit, `df60e90`, was made by a setup script and its trailer names Claude Fable 5.1; it only adds two files of quality limits.
