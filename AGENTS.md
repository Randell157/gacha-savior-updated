<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project instructions

Read [CLAUDE.md](CLAUDE.md) for this repository's commands, architecture map, design system, review rubric, and workflow rules. Several tools work in this repo (Claude Code, Antigravity), so the repo is the source of truth: anything a tool keeps outside it (memory, notes, a vault) may not reach the next one.

### The owner's working rules

- **Mockup before any UI change.** Make one self-contained HTML file and show it inside the chat (T3 Code's `html_preview` and `html_render`), and let the owner pick options. If those tools aren't there, or the mockup needs a full-width page, put it in `.mockups/` (gitignored) and open it in the browser pane (the `mockups` config in `.claude/launch.json`, port 4100). After the picks, run a design critique on the mockup, fold in the accepted fixes, and get the owner's approval before building.
- **Nothing is committed, pushed or deployed until the owner says so.** Commits stay local on the phase branch; the push happens only as part of a release. Run lint, `npx tsc --noEmit`, `npm test` and `npm run build` before asking to commit, and let the owner try a test build. Run `npm run test:e2e` only when asked, though specs still get updated when features or copy change.
- **Every step has "finished when" boxes in `docs/DESIGN.md`.** Tick one only after checking it, and write in the box what proved it. A fresh reviewer checks the step against `docs/REVIEW_RUBRIC.md` before it's reported as finished.
- **Ask before planning.** Before writing a new phase or step into `docs/DESIGN.md`, ask the owner questions until nothing in it is a guess.
- **Keep docs current in the same change:** `CLAUDE.md`, `docs/ARCHITECTURE.md`, and README credits for anything made by someone else.
- Keep the already-committed `nextjs-agent-rules` block; leave any new Next.js blocks in this file unstaged when committing.

### Picking up where another tool left off

1. Run `git status`, `git log -5` and `git diff` to see what changed since you last looked.
2. Find the current phase and the next step in `docs/DESIGN.md` (the unchecked boxes under the latest phase).
3. Before you stop, leave the state in the repo: tick or add boxes and decisions in `docs/DESIGN.md`, update `docs/ARCHITECTURE.md` if code changed, and say in your last message what changed, what you verified and what comes next.
