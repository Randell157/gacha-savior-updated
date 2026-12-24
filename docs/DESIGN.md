# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-12-23

This document describes what comes next for Gacha Savior and how each piece will be built. For how the app works today, see [CLAUDE.md](../CLAUDE.md).

## Goals

1. **Data follows the account.** An upload made on one device shows up on every device the user logs in from.
2. **Genshin goes deeper.** The app moves from showing totals to answering real questions: which artifacts are good, what a character is wearing and how strong their kit is, and how close the user is to pity.
3. **A codebase that can grow.** One shared data layer and working lint, so new features and new games don't keep copying the same code.
4. **Keep the current look** until version 1.3. New pages and features use the same visual style the site has today, or one very close to it (see [UI style](#ui-style)). Version 1.3 ([Phase 8](DESIGN_ARCHIVE.md#phase-8-version-13-redesign)) is the one planned redesign, approved by the user on 2026-11-27; once it ships, the new design system replaces the UI style section.

### Not in scope (for now)

- Honkai: Star Rail and Zenless Zone Zero. The game picker stays, but those games wait until the Genshin work below is done. Phase 1 keeps the data model game-aware so adding them later doesn't need a rewrite.
- Pulling wish history straight from the game's URL, and per-character artifact scoring. Both were considered and set aside (see [Decisions](#decisions)).

## Decisions

| Question | Decision | Why |
|---|---|---|
| Where uploaded data lives | Firestore, under the user's account | Works across devices and survives clearing the browser. |
| Next focus | Deepen Genshin before adding games | Finish one game well first. |
| Genshin features | Artifact analysis, detail pages, wish history tracker | Chosen. A material planner was considered and not included, then added to Phase 6 (2026-11-11). |
| Wish history source | UIGF JSON file import, plus paimon.moe Excel exports | UIGF is the standard format of Snap Hutao and other tools; paimon.moe has no UIGF export, and its Excel file is often the only record older than the game's six months. Both work like the GOOD upload and need no server. |
| Game data (stats, talents, images) | `genshin-db` npm package, extracted at build time | Works offline and is kept up to date (v5.2.14, updated Sept 2026). It's 187 MB unpacked, so it must never be shipped to the browser. |
| Artifact score | Crit Value: CRIT Rate × 2 + CRIT DMG | Widely understood and easy to explain. |
| Groundwork | Fix lint, shared types, Firebase config from env | Chosen. Tests deferred. |
| Username login | Keep it, with the email looked up by a server route using the Firebase Admin SDK | Keeps the current login experience without making emails publicly readable. |

## UI style

Since version 1.3 the site uses the **Codex design system**, written up in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md): its colors and contrast, type, spacing, frames and ledgers, motion, and how element and rarity colors are used. New pages use its tokens and parts (shown on `/dev/design` in development) and should look like they were always part of the site. Small improvements such as spacing, phone layouts, loading and empty states are fine; any bigger visual change is for the user to decide, with a mockup first.

## Roadmap

Each phase builds on the one before it. Phase 2 comes first so later phases build on a consistent UI. Phases 3, 4 and 5 depend on Phase 1 but not on each other, so their order can change.

| Phase | Work | Depends on | Status |
|---|---|---|---|
| 0 | Groundwork: lint, shared types and parsing, env config, sign-up fix | — | **Done** (2026-11-01) |
| 1 | Firestore storage and one shared data hook | 0 | **Done** (2026-11-02) |
| 2 | UI review and consistency pass | 1 | **Done** (2026-11-02); still open for a few more UI changes the user is considering |
| 3 | Artifact analysis | 1 | **Done** (2026-11-06) |
| 4 | Character and weapon detail pages | 1 | **Done** (2026-11-06) |
| 5 | Wish history tracker | 1 | **Done** (2026-11-11) |
| 6 | Version 1.1: showcase and build card, upload changes, material planner, wish additions | 3, 4, 5 | **Done** (2026-11-13, released as v1.1.0) |
| 7 | Version 1.2: today's farming list, artifact cleanup, notes and tags, spare weapon copies, quick search, year in review, coming-soon characters, splash art on character pages | 6 | **Done** (2026-11-27, released as v1.2.0) |
| 1.2.1 | Security fixes from audit run 3: shared rate limits, a daily reset-email cap, hardening | 7 | **Done** (2026-11-27, released as v1.2.1) |
| 8 | Version 1.3: a redesign of the whole site (look, layout and navigation) | 7 | **Done** (2026-11-28, released as v1.3.0) |
| 1.3.1 | Security fixes from audit runs 4 and 5: a per-route write ceiling, the username rule, a recent sign-in before renaming (App Check held) | 8 | **Done** (2026-11-29, released as v1.3.1) |
| 9 | Version 1.4: daily-reset countdown, spreadsheet export, materials tab, collection progress, account timeline, build card shapes, wide-screen sides | 8 | **Done** (2026-12-03, released as v1.4.0) |
| 1.4.1 | Day One Player tag, material icons on the overview; later the same day, the timeline points cap and constellation fixes | 9 | **Done** (2026-12-04, released as v1.4.1) |
| 1.4.2 | Security hardening: a Content-Security-Policy allowlist, the signed-out routes' timing difference, a per-IP daily reset limit | 1.4.1 | **Done** (2026-12-05, released as v1.4.2) |
| 1.4.3 | A key on the Materials tab for the gold diamond (farmable today) | 1.4.2 | **Done** (2026-12-05, released as v1.4.3) |
| 10 | Version 1.5: per-character artifact score, banner history, pull savings, a hidden Profile email, finishing a cut-off sign-up | 1.4.1 | **Done** (2026-12-15, released as v1.5.0) |
| 11 | Version 1.6: crafting hints, endgame modes (Spiral Abyss and Imaginarium Theater), public profiles, installable app | 10 | **Done** (2026-12-22, released as v1.6.0) |
| 12 | Version 1.7: code cleanup with `/simplify` (and a Ponytail trial), a text pass with the `humanizer` skill | 11 | Planned 2026-12-17 |

---

Finished phases (Phase 0 through Phase 11, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

## Phase 12: Version 1.7: code cleanup and a text pass

> **Planned 2026-12-17, to start after 1.6 ships,** on a `phase-12` branch from `main`. It comes after Phase 11 so the cleanup and the rewrite don't redo code and text that Phase 11's features are about to change. Neither part adds features or changes the look.

> **Where it stands (2026-12-24):** 1.6.0 is live (tag `v1.6.0` on `99df374`). Step 1 is done and reviewed, on the local branch `phase-12` (made from `main` at `2aa88d0`, two docs commits ahead of GitHub; they go up with 1.7). The first trial compared two different files, so the user asked for an even one (trial B: the same file, two runs with and two without). Trial B is done and Ponytail didn't meet the bar (9% more tokens with it), so **the user chose to remove it** (2026-12-22) and to keep the first trial's cleanup of `yearInReview.ts` and `timeline.ts` (in `src/lib/genshin`). Ponytail is gone, checked in a new session the same day. The user checked the year in review and timeline pages on the test build and had step 1 committed. Steps 2 to 9 were re-planned by area the same day; see "The Ponytail trial" under step 1. **Step 2, the wishes area, is done, reviewed and checked by the user on the test build (2026-12-22)**. **Step 3, artifacts, scoring and weapons, is done, reviewed and checked with the user on the test build (2026-12-22).** **Step 4, characters, is done, reviewed and checked with the user on the test build (2026-12-22).** **Step 5, planner, materials and Endgame, is done, reviewed and checked with the user on the test build (2026-12-23).** **Step 6, overview, showcase and build cards, is done, reviewed and checked on the test build with the user's account (looking only), and the user approved the commit (2026-12-23).** The five small fixes after it are done too (2026-12-23). **Step 7, timeline, uploads, downloads and search, is done, reviewed and checked with the user on the test build (2026-12-23).** **Step 8, site pages and shared pieces, is done, reviewed and checked by the user on the test build (2026-12-24).** Next: step 9. The user chose Claude models for now (2026-12-22), the reviewer too.
>
> **Easy to break in a cleanup, learned while building 1.6** (the reasons are in ARCHITECTURE: "Offline, read-only", and the "Public profiles" bullet under "Auth and Firestore"):
> - `src/lib/endSession.ts`, `src/lib/savedData.ts`, `forgetSavedData` in `src/lib/firebase.ts` and `AuthContext`: the order of the steps matters, only one tab may wipe, and each odd-looking guard answers a bug that was seen. `npm test` doesn't cover the order. After touching them, run `.mockups/wipe-check.cjs` (43 checks) on an emulator production build; `.mockups/emu-restart.sh` makes and serves one on port 3200 once `npm run emulators` is up. Both are gitignored, on the owner's PC only.
> - Saves of an account's data that are transactions go through `untilSaved` or `saveWhenOnline`, there or where they're called (`saveShown`); sign-up's `claimProfile` doesn't need it; plain writes don't need it. Reads go through `readDoc`, not `getDoc`.
> - Tested modules can't import `@/`, which is why `ownEntry` exists twice (`utils.ts` returns undefined, `weightsLookup.ts` null).
> - Run e2e with its own two workers. Four at once made slow first loads look like failures.

### What the user decided (2026-12-17)

- **Code cleanup, the whole codebase.** The problem: the code has grown over eleven phases, and repeated or roundabout code makes each later change cost more (more to read, more tokens, more places for a bug). In scope: everything in `src` (pages, components, hooks, `src/lib`, the API routes) and `firestore.rules`. The tool is the built-in `/simplify` skill, run one area at a time. (2026-12-22: split into eight steps by area, with the risky parts last and alone, and a Gemini review after each. The goal is tidy code; slow spots go on a list for the user to pick from later.) **No change in behavior:** what players see and what's saved stay the same, and the tests prove it. Out of scope: new features, visual changes, generated data in `src/data/genshin/`, and the scripts in `scripts/`.
- **Ponytail, tried on the side.** It doesn't clean up code that's already there. It makes Claude write less code from then on, and it adds hooks that run in every session (see [SKILL_CANDIDATES.md](SKILL_CANDIDATES.md)). It's tried first, on one small area, and kept only if it helps.
- **A text pass over everything players read on the site,** with the `humanizer` skill, so it sounds like a person wrote it. Every page, dialog, empty state, error, toast, tooltip, `aria-label` and page title. The README, `docs/` and code comments are out of scope. The site's copy rules still hold: sentence case, "Log in" as two words, American spelling, "owned" not "obtained", and game names and terms as the game writes them. **The user approves each change:** for each page, a list of the current and proposed wording, each line approved or turned down, before anything changes.

### Steps, and what finished means for each

1. **Trying Ponytail**
   - [x] Its repo (`DietrichGebert/ponytail`) read again at the version to be installed: what each hook runs and when, and that it makes no network calls. Recorded in `SKILL_CANDIDATES.md`, then installed for this folder only. (2026-12-22: read at v5.4.0. One network call exists, off unless a `webhookUrl` is filled in, and none is. `claude plugin list` shows 5.4.0 with local scope, its folder is at the commit that was read, `4b36f09`, and it's turned on only in this folder's `.claude/settings.local.json`.)
   - [x] Tried on one small piece of step 2's work, compared with the same kind of work without it: tokens used, and whether the review rubric's evidence and the finished checklists still came out whole. Recorded here. (2026-12-22, trial B below, the same file four times: 21,474 tokens written on average without it, 23,310 with it. All four runs passed every check and gave a whole checklist with evidence. The first try used two different files, so it doesn't count.)
   - [x] Kept or removed, with the reason recorded in `SKILL_CANDIDATES.md`; if removed, its hooks are gone (checked in a new session). (2026-12-22: removed, reason recorded. Checked in a new session: no "PONYTAIL MODE ACTIVE" text in it; `claude plugin list` and `claude plugin marketplace list` don't name it; no mention in `.claude/settings.local.json` or `~/.claude/settings.json`, where `pluginConfigs` is empty. Two unused leftovers in `~/.claude/plugins`, `cache/ponytail` (13 MB) and the empty `data/ponytail-inline`, were deleted with the user's OK; a search of `~/.claude` then found no file or folder with its name.)

   **The Ponytail trial** (the user's picks, 2026-12-22):
   - **Test area:** `src/lib/genshin/yearInReview.ts` without Ponytail, then `src/lib/genshin/timeline.ts` (309 lines, 211 of code, 19 tests) with it.
   - **It helps if** the second piece writes at least 15% fewer tokens (**20,992 or fewer**), and all tests pass, behavior is unchanged, and the checklist and evidence come out whole. One pair of files is a small test, so a result near the line could be luck.
   - **Measured** from Claude Code's own session log, helpers included, from the start of `/simplify` to the end of the checks. Tokens written is the main number, because tokens read depends on how long the chat already is.
   - **First piece, without Ponytail (2026-12-22, Claude Opus 5.6, medium effort):** 24,697 tokens written (7,230 main, 17,467 by the 4 helpers) in 20 replies; 1,410,165 read from cache. The file went from 302 to 298 lines (210 to 206 of code), and one file changed. `npm test` 504 of 504 before and after, no test touched; `npx tsc --noEmit`, `npx eslint src e2e` and `npm run build` pass. Old and new gave the same answers on 2,000 random year reviews. The checklist and evidence came out whole.
     - Changed: its copy of `byOrder` is gone, each banner's pity is worked out once instead of twice, the ten-pull search filters once and no longer reads the banner back out of a text key, a limit that never applied is gone, and two exports nothing used are private.
     - Turned down: sharing the 50/50 tally with `fiftyFiftyRecord` (it changes `wishes.ts`, outside the trial; look at it in step 2), and sorting a list of streaks instead of keeping the best one (no clear gain).
   - **Second piece, with Ponytail (2026-12-22, same model and effort):** 18,206 tokens written (6,901 main, 11,305 by the 4 helpers) in 20 replies; 1,126,597 read from cache. That's 6,491 fewer (26%), under the bar of 20,992. The file stayed at 309 lines (211 to 210 of code), and one file changed. `npm test` 504 of 504 before and after, no test touched; `npx tsc --noEmit`, `npx eslint src e2e` and `npm run build` pass. Old and new gave the same answers, key order included, on 8,000 random summaries, 2,000 random saved lists and 2,000 thinnings (16,521 points dropped). The checklist and evidence came out whole. Followed from `.mockups/ponytail-trial.md` (gitignored, on the owner's PC).
     - Changed: its copy of `roundCv` is gone, the "leave out empty constellations" object is built in one place instead of three, and three exports nothing used are private.
     - Turned down: re-measuring the whole list for each dropped point in `capTimeline` (shorter, but slower), reading the saved numbers through `TIMELINE_METRICS` (a metric added later would make old points get dropped), and a separate `mergeAdded` (it only moves code). Outside the trial, look at them in step 2: moving `pullDate` to `wishes.ts`, and sharing `DAY` with `accountHistory.ts`.
     - One slip, counted in the tokens: the first check run lost its lint, type check and build output, so those three were run again.
   - **What one pair of files can't prove:** that Ponytail caused the saving. The files are different, and the second may just have had less to fix: one helper found nothing to change. Almost all of the saving (6,162 of 6,491) came from shorter helper reports; the main chat wrote only 329 fewer (5%). It also says nothing about new features, UI work, long sessions or the usage limit as a whole, since most tokens are read, not written.
   - **Trial B, the same file (the user's idea, 2026-12-22; they picked two runs each way):** `timeline.ts` as it was at `2aa88d0`, in a throwaway copy, a new headless session per run, in the order without, with, with, without. Steps and the rules for judging it, written before the runs: `.mockups/ponytail-trial-b.md` (gitignored; the runs' logs and diffs are in `.mockups/trial-b/`).

     | Run | Ponytail | Tokens written | Main | Helpers | Lines after (from 309) | Of code (from 211) |
     |---|---|---|---|---|---|---|
     | 1 | off | 21,722 | 5,961 | 15,761 | 315 | 213 |
     | 2 | on | 23,592 | 7,056 | 16,536 | 310 | 208 |
     | 3 | on | 23,028 | 6,440 | 16,588 | 309 | 210 |
     | 4 | off | 21,225 | 7,557 | 13,668 | 317 | 215 |

     - **Result: the bar wasn't met.** With Ponytail the average was 9% higher, not 15% lower, and both runs with it were higher than both without. So the first trial's 26% came from the easier file or luck, not from Ponytail.
     - **Quality was even.** Every run: 504 of 504 tests, lint, type check and build pass, the same answers as the original, no other file touched, evidence whole. All four found the main fix (`makeAdded`) and the three unused exports. Only runs without it reused `SLOT_ORDER`; only runs with it dropped a spare step in `axisTicks`, and both wrote an extra check for that. The code came out about 5 lines shorter with it.
     - **Can't prove:** that Ponytail always costs more. Two runs each on one cleanup is still small, and it wasn't tried on new features.
   - Step 2's baseline is taken after this trial, so it won't include these lines; `yearInReview.ts` was 302 lines before it.
   - **Fresh review (2026-12-22, Gemini Neon, medium effort, one round, against `docs/REVIEW_RUBRIC.md`):** everything passed except `npm run lint`; each finding was then checked against the code.
     - **Lint, fixed:** 24 errors, all in the security-audit skill's own scripts in `.claude/skills/` (gitignored, not site code). The checks above ran `npx eslint src e2e`, so they missed it. `eslint.config.mjs` now skips `.claude/`, and `npm run lint` passes.
     - **A wish with a broken date, left as it is:** `yearInReview` would now drop it where the old code could count it toward pity. None can get in: `parsePull`, the paimon.moe reader and `pullsFromChunks` all refuse a time that doesn't fit the pattern.
     - **How trial B's tokens were counted, left as it is:** the reviewer says `count-tokens.cjs`, named in the gitignored notes, can't read the runs' logs. The totals in the table match the logs' own `result` lines.

   **How steps 2 to 9 run** (the user's picks, 2026-12-22). Each step is one area, with its pages, components and logic together, in a fresh thread. Its boxes are these, plus any listed under the step:
   - **Tidy:** `/simplify` run on the area; each finding applied or turned down, with the turned-down ones and why listed under the step. No change in behavior or look. A shared piece used by other areas is changed only if every place that uses it is checked too.
   - **Slow spots** are written in the list below, not fixed. The user picks later which to fix.
   - **Checks:** `npm test` (no test removed or loosened, only imports moved), `npm run lint`, `npx tsc --noEmit` and `npm run build` pass.
   - **Same look:** on the emulators, the area's pages look and act the same in both themes at 375 and 1,280 px, with no console errors.
   - **Second opinion** (for now a fresh Claude Sonnet 5.6 subagent, medium effort, instead: the user's choice, 2026-12-22)**:** a fresh Gemini subagent, started from the same thread (T3 Code's `delegate_task`), reviews the step: Neon (medium effort) by default, Helium (medium) when the change is small and low-risk, always Neon for step 9. It checks against `docs/REVIEW_RUBRIC.md` and compares old and new code for changed behavior. Each finding is checked against the code before it's fixed. If Gemini did the tidying, Claude reviews.
   - **Wrap-up:** line counts after, recorded under the step; `docs/ARCHITECTURE.md` updated where modules were merged, moved or renamed; the user's test build, then a commit when they say.

   **Baseline (2026-12-22, at `3cc47dd`):** 253 files, 37,914 lines, without tests and generated data; 504 tests. Every file is in exactly one step (checked with a script).

   **Slow spots found** (not fixed; times are guesses from reading the code, not measured):
   - **Banners view, scrolling (step 2):** each time you scroll into another version, every banner row shown is redrawn, because the "version in view" mark is kept at the top of `BannerHistory.tsx`. Fine with the first 10 phases; after jumping to an old version, about 100 rows and over 1,000 icons, so a phone may stutter. Fix: keep the mark inside `BannerContents`.
   - **Year in review, opening or switching years (step 2):** `luckierThan` in `yearInReview.ts` does about 4,000 × (5★s)² small sums. Nothing at 30 5★s in a year; maybe 40 to 100 ms at 100. Fix: keep the sums it has already done.
   - **Artifacts, Equipped view (step 3):** each letter typed in the character search, and each row opened or closed, redraws every row (up to 130 rows with 650 pieces). Maybe 100 ms or more on a phone. Fix: keep each `EquippedRow` as it is (`React.memo`) unless it changes.
   - **Artifacts, sorting by set or Crit Value (step 3):** names and scores are worked out again for every comparison. On this PC with 2,000 made-up pieces: 15 ms by set, 10 ms by Crit Value. Maybe 60 to 100 ms on a phone. Fix: work each one out once, then sort (`ARTIFACT_SORTERS`).
   - **Weapon page, first visit on a slow connection (step 3):** it may download the character data too (about 27 KB zipped, not checked in a build), because `Stars`, `PlanSummary` and `CRAFTING_NOTE` live in files that use it. Fix: move those three into small files of their own.
   - **Weapons, Cards view (step 3):** the phone rows and the desktop cards are both built and one is hidden, so 60 weapons are drawn as 120. Fix: one layout for both sizes, which needs a look at the design.
   - **Character page, opening it or stepping to the next one (step 4):** `useOwnedSince` works out the whole account history three times (both steppers and "Owned since"). On this PC with 3,000 made-up wishes: about 16 ms each, so about 50 ms; maybe 200 ms on a phone. Fix: work it out once in `CharacterDetail` and pass it down, with the steppers' neighbors.
   - **Roster (step 4):** the same history is worked out for every sort, though only Date owned uses it. Fix: skip it for the other sorts.
   - **Roster, opening or closing the quick view (step 4):** all 126 tiles are redrawn. Maybe 30 to 60 ms on a phone. Fix: a tile component of its own with `React.memo`.
   - **Character page, first visit (step 4):** the build card's code (about 23 KB zipped, not checked in a build) loads although its dialog is closed. Fix: load it when the dialog opens, as the overview does, and add it to `lib/laterParts.ts` for offline.
   - **Planner and today's farming, big bags (step 5, the biggest one found so far):** every plan goes through the whole bag about four times to match names. Measured on this PC with 1,330 kinds of item and 20 plans: about 93 ms, against 5 ms with a small bag; maybe 400 ms on a phone. The Planner does it twice each time it redraws (once for its cards, once in `FarmingToday`): on each switch, tick, message and dialog. The minute clock does it again, on the overview too. Fix: read the bag once and keep the result (a `WeakMap` by `materials` in `materialPlanner.ts` and `crafting.ts`). That alone should bring 93 ms to under 10.
   - **Materials, searching (step 5):** each letter redraws every matching tile, up to about 370 with a one-letter search, because Talent books and Weapon materials have no page limit. Maybe 80 to 150 ms on a phone. Each of those tiles also looks through all 517 materials for its domain (under 2 ms here). Fix: `useDeferredValue` for the results, and one lookup by key.
   - **Materials, once a minute (step 5):** the whole tab is redrawn by the clock, though only the weekday matters. Fix: a hook that keeps only the weekday.
   - **Home page, first visit (step 6, the one most new visitors would feel):** the sample overview far down the page loads at once, with the build card (weapon data, about 46 KB zipped) and the material list (13 KB). Fix: load the sample when it's nearly in view, in a box of the same height.
   - **Overview, any redraw (step 6):** all weapons and materials are sorted again on each showcase edit, tile press or upload message. On this PC with 350 weapons and 500 materials: about 4 ms; maybe 20 ms on a phone. Fix: `useMemo` in `Genshin.tsx`.
   - **Edit showcase, typing a title or dragging a card (step 6):** each letter redraws all five slots and their five closed character pickers. About 2 ms here before drawing; maybe 10 ms and more on a phone. Fix: the title form in a component of its own, and the picker's list worked out only while it's open.
   - **Arrange, dragging a part (step 6):** every move redraws all seven parts of the card, though only one moves. Not timed. Fix: `React.memo` on the part's contents.
   - **An upload that replaces another (step 6):** `snapshotBuilds` looks through all artifacts for each character, three times. With 130 characters and 2,000 artifacts: about 23 ms here, maybe 115 ms on a phone, once per upload. Fix: group the artifacts by holder first.
   - **Side art (step 6):** two full-size pictures (about 250 KB each) shown very faint. Fix: smaller copies made by `images:splash`.
   - **Timeline, Uploads, with many uploads (step 7):** pointing at a dot or diamond redraws the whole chart, and the clock redraws the chart and the "Every upload" table once a minute, writing every date and number again. On this PC with 500 uploads (the most kept): about 200 ms for the chart and 350 ms for the table; with 20 uploads, about 8 and 15 ms. Fix: make the date and number formatters once, which brings 1,000 of each from about 200 ms to 4 (`formatValue` in `ChartAxes.tsx`, `dateLabel` in `TimelineChart.tsx`), then keep the table as it is (`React.memo`) unless its numbers change.
   - **Timeline, first visit (step 7):** it may load the Wishes page's stats code, because `itemIcon` lives in `WishStats.tsx` (not checked in a build). Fix: move `itemIcon` to a small file of its own.
   - **Features page, first visit (step 8):** the whole sample loads at once, about 75 KB extra zipped (from an older build). Same fix as the home page's.
   - **Every first visit (step 8):** the login and saved-data code loads on every page, even About: 401 KB of scripts there, 133 KB of it Firebase (from an older build). Fix: load it later on pages that don't need an account, which touches step 9's files.
   - **Genshin hub (step 8):** it loads the character file (25.8 KB) only for the portraits' element colors.
   - **Moving between pages (step 8):** each page draws its own top bar, so it's built again on every move. Maybe 5 to 15 ms on a phone. Fix: draw it once in the root layout.
   - **Too small to notice (step 8):** everyone downloads the preview game themes' colors; every page holds the closed iPhone install dialog; search boxes save on every letter; the 60 wall portraits carry long lists of image sizes.
   - **Too small to notice (step 7):** opening the spreadsheet dialog builds all three whole sheets for a preview of three rows (about 25 ms here).
   - **Too small to notice (step 6):** Fill by level also works out everyone's Total CV (3 ms per press).
   - **Too small to notice (step 5):** `farmingList` goes through all 257 weapons' costs each time (0.4 ms).
   - **Too small to notice (step 4):** a closed character picker still sorts its names each time the page redraws.
   - **Too small to notice (step 3):** the Planner's closed "Add a weapon" list is still worked out each time the page redraws; pressing Keep matches all marks twice, felt only near 1,000 marks.
   - **Too small to notice (step 2):** `bannerHistory` looks through the whole banner list for each event wish; `yearInReview` goes over the whole history about seven times per year picked; the History view works out Character Event's 5★s twice.

2. **Code cleanup: wishes** (16 files, 4,078 lines)
   - Covers the Wishes page and year in review, with banner history, pull savings and the wish logic. From step 1: look at sharing the 50/50 tally with `fiftyFiftyRecord`, and at moving `pullDate` to `wishes.ts`.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-22, Claude Opus 5.6, medium effort: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-22: `npm test` 504 of 504, no test touched but for imports; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 181,435 comparisons on 750 random wish histories, in 50 seconds. On the emulators, signed out and in, light and dark, at 375 and 1,280 px: the HTML of every view, the saved year cards and the downloaded wish file are identical before and after, with no console errors. Seven screenshots differ by at most 32 pixels, each by one color step, as two runs of the old code do. The Timeline page, which uses the moved `pullDate`, loads signed in and out with no console errors.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-22: Gemini Neon, medium effort, one round. Nothing failed and no changed behavior found. Its one note: `wishDay`, `wishDate` and `poolLabel` have no tests of their own; left, because this step only moves test imports, and offered to the user.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-22: the 16 files went from 4,078 to 4,081 lines, plus 2 in the new `src/lib/months.ts`. The pages and components lost 19, `bannerHistory.ts` 12 and `yearInReview.ts` 3; `wishes.ts` grew by 37 because the shared pieces and `pullDate` live there now, and `timeline.ts` lost 16. ARCHITECTURE has the new places.)

   **What changed** (no change in behavior or look):
   - One copy instead of several: the month names (new `src/lib/months.ts`, was in five files here), the wish dates (`wishDay` and `wishDate`, now in `wishes.ts`), one banner's pulls in order (`poolPulls`), the UID check (`isGameUid`), the item key (`itemKey`), banner names (`poolLabel`), the 3★/4★/5★ check, the 50/50 tag (`FiftyFiftyChip`), the Year in review button, and the year card's highlight boxes and "+N" tiles.
   - **The two ideas from step 1, both done:** `yearInReview` and `fiftyFiftyRecord` share `tallyFiftyFifty`, and `pullDate` moved from `timeline.ts` to `wishes.ts` word for word. In step 7's files only imports changed (`accountHistory.ts`, the timeline page and `timeline.test.ts`), besides the function leaving `timeline.ts`.
   - Shorter forms: the last-match loops in `bannerHistory.ts`, the row numbers in the Banners view, Pull savings' number boxes (names and caps come from the lists already there), chart options its only user always gave, and exports nothing else used are private.

   **Turned down:**
   - Sharing the "save as picture" code with the build card's save dialog, and its screen-size check: it means changing step 6's files. **Look at it in step 6.**
   - Using `MONTHS` in `AccountHistory`, `TimelineChart`, `ownedDates.ts` and `offline.ts`, and `itemKey` for the same rule in `accountHistory.ts`, `artifactSets.ts`, `crafting.ts`, `endgame.ts`, `materialPlanner.ts`, `materials.ts` and `weapons.ts`: other steps' files. **Look at them in steps 3 to 8.**
   - One shared number formatter and plural helper: they're one-line helpers, and a longer shared name would make dozens of places harder to read.
   - Moving `savedPity` and `luckWords` into the logic files, and `itemIcon` out of `WishStats`: it only moves code.
   - Putting the game's numbers (42, 90, 180) into the "How to use" text by code: that's text for reading, and step 12 goes over it.
   - Dropping a sort in `yearInReview`: the same only if every caller passes sorted wishes.
3. **Code cleanup: artifacts, scoring and weapons** (31 files, 4,426 lines)
   - Covers the Artifacts and Weapons pages, the weapon page, artifact cleanup, scores, stats and equipment.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-22, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-22: `npm test` 504 of 504, no test touched; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 166,976 comparisons on 216 random accounts, in 51 seconds, among them the HTML of the whole Artifacts, Weapons and weapon pages with random filters and sorts; three mistakes put in on purpose were all caught. On the emulators, signed out and with two test accounts, light and dark, at 375 and 1,280 px: the HTML of all 934 saved views is the same but for the clock (the reset countdown, the Timeline's today). 110 of the pictures differ slightly; the ones looked into differ inside small icons and portraits, or by the clock, as two runs of the old code do. No console errors, and the same Next.js image hints before and after. Outside the area, the overview, roster, Timeline, Endgame, Materials, Wishes, home and Features pages, quick search to a set and the build card open with no errors.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-22: **by Claude Sonnet 5.6, medium effort, not Gemini, because the user chose Claude models for now.** One round, no bug in normal use. Fixed: a hand-edited saved sort (`"__proto__"`) would have crashed the list; the page size was in two files and is now in one; the signed-out "(0)" counts are plain text again, since they could have shown other digits in some languages. Left: `countKind` and `shortSlotName` have no tests of their own, because this step adds none; the old-and-new comparison covers them. Offered to the user.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-22: the 31 files went from 4,426 to 4,373 lines. The Artifacts page lost 32, `ArtifactCleanup.tsx` 9, `CharacterScore.tsx` 12, `ArtifactSlotCard.tsx` 10 and `artifactCleanup.ts` 12; `artifactFilters.ts` grew by 15 and `characterScore.ts` by 9, because the shared pieces live there now. Outside the area only import lines changed, in the character page. ARCHITECTURE has the new places.)

   **What changed** (no change in behavior or look):
   - One copy instead of several: the six artifact sorts (`ARTIFACT_SORTERS`), "Show N more" and its page size on Artifacts, the Type, Rarity and search test on Weapons (`matchesFilters`), a weapon's "Sword · 5★ · Lv. 90 · R1" line (`WeaponFacts`), a slot in one word (`shortSlotName`), whether a substat counts fully, half or flat (`countKind`) with its diamond (`MARK`), the list of weighted stats, the name block of an Equipped row, and the piece groups in `artifactCleanup.ts`.
   - Uses what was already there: `SLOT_ORDER` and `totalCritValue` from `showcaseBuild.ts`, `isCritStat`, `MAX_ROLL` (in place of a second list of CRIT rolls), `WeaponIcon` in the weapon picker, and `TIER_MINIMUMS` in the summary tiles' text. `getWeaponRarity` moved to `weapons.ts`.
   - Shorter forms in `matchKeepMarks`, `WeaponPlan` and the Lock chips; props nobody passed are gone, exports nothing else used are private, and wrong comments and indentation are fixed.

   **Turned down:**
   - **The idea from step 2, sharing `itemKey` with `artifactSetId` and `weaponId`:** each is one clear line, and sharing it from `wishes.ts` would make sets and weapons depend on the wish code. At least five more copies are in steps 5 and 7's files. **Look at one shared helper in step 8.**
   - One "Show" switch for signed in and out: the signed-out zeros could look different in some languages.
   - Sharing the phone Filters button, the small `Chip`, and a character's address (written in about 13 places): other steps' files. **Look at them in steps 4 and 8.** The same for `SLOT_ORDER` in the character page (step 4), and the slot word and CRIT test in the build cards (step 6).
   - One `ownEntry` instead of two, and dropping `min` from `levelingRange` (it always equals `now`): tests check both as they are.
   - One "clear every filter" list for the page and quick search: the page would still need its own setters.
   - `MAX_REFINEMENT` in `weaponDetails.ts`, and moving `sparesOf` and `allSpares` into `weaponSpares.ts`: no clearer, and the second would break the unit tests' imports.
4. **Code cleanup: characters** (29 files, 4,370 lines)
   - Covers the roster, the character page, the collection, filters, notes and owned dates.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-22, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-22: `npm test` 504 of 504, no test touched; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 177,329 comparisons on 1,309 random accounts, in 50 seconds, among them the HTML of the whole roster, collection and character pages, the quick view, filters, picker and notes (open and closed); six mistakes put in on purpose were all caught. On the emulators, signed out and with three test accounts, light and dark, at 375 and 1,280 px: of 1,521 saved views, 1,505 have the same HTML once React's own numbered ids and the reset countdown are left out; the other 16 are the Timeline, the same but for where its lines sit, which follows the clock. The downloaded spreadsheets hold the same data. Focus, tag limits and spoken messages in the notes, and the phone show/hide buttons, act the same in old and new. The pictures of the characters pages differ by at most 9 color steps, but for 12 pixels in one. No console errors. The test accounts' saved data is the same as at the start.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-22: **by Claude Sonnet 5.6, medium effort, not Gemini, because the user chose Claude models for now.** One round, no changed behavior found. Its one finding, a stale sentence in ARCHITECTURE about `CharacterFilters`, is fixed. Its optional note, that other files still write out a character's address, is the step 8 item below.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-22: the 29 files went from 4,370 to 4,322 lines. `CharacterExtras.tsx` lost 23, `roster.ts` 17, the roster page and `collection.ts` 6 each; the character page grew by 10, because its shared phone button is spelled out once with its props. No file outside the area changed. ARCHITECTURE has the new places.)

   **What changed** (no change in behavior or look):
   - One copy instead of several: the phone "Show / Hide" button on the character page (`PhoneToggle`), a roster tile's classes, "is anything narrowing the roster", the element, region and rarity groups in `collection.ts` (`groupsOf`), and the two lookup lists in `genshinCharacters.ts`.
   - Uses what was already there: `SLOT_ORDER` from `showcaseBuild.ts`, `MONTHS` from `months.ts`, `isTravelerKey` from `equipment.ts`, `ownEntry` in `characterExtras.ts`, `rosterKey` in place of two hand-written Traveler rules in `roster.ts`, `normalizeCharacterKey` in `comingSoon.ts`, and `buildRoster` for the collection page's list.
   - New: `characterHref(key)` in `genshinCharacters.ts`, a character's page address, used by the roster and `CharacterStepper`.
   - Shorter forms: one sort direction in `sortRoster`, and the roster takes the `useOwnedSince` dates as they are. `BaseStats`' unused "list" layout is gone, exports nothing else used are private, and wrong comments and indentation are fixed.

   **Turned down:**
   - **Sharing the small `Chip`** with the weapon page, and `characterHref` in the 13 other places: other steps' files. **Do both in step 8.**
   - One Traveler check everywhere: `characterNotes.ts` tells "Traveler" from "traveler", so a hand-edited key would start moving notes and stars.
   - One helper for an element's class: a hand-edited saved element ("constructor") would change the portrait's background.
   - `ownedDates.ts` using `dayNumber` and `localDay` from `pullSavings.ts`: dates would then depend on the wish code. **Look at a small shared date file in step 8.**
   - One owned-dates and stepper calculation for the whole character page: it's a slow spot, listed above.
   - Moving `characterFacts` out of `CharacterGameInfo`, sharing the panel's class string, and building the phone's Tags row with the other filter rows: no clearer.
5. **Code cleanup: planner, materials and Endgame** (23 files, 4,554 lines)
   - Covers the Planner, Materials and Endgame pages, farming and crafting.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-22, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-22: `npm test` 504 of 504, no test touched; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 51,286 comparisons on 889 random accounts, in 51 seconds, among them the HTML of the whole Planner (dialog too), Materials and Endgame pages, both Plan sections and today's farming, in five languages, four time zones and with odd crafting recipes; eight mistakes put in on purpose were all caught, one of them only after the random accounts were given two copies of one weapon. On the emulators, signed out and with three test accounts, light and dark, at 375 and 1,280 px, with the clock fixed: the HTML of all 946 saved views is the same, but for the signed-out Overview caught on its way to the log-in page in two, and one image setting made by the picture script in one. The downloaded spreadsheets are identical. Switches, Add, Edit, Update, Remove and farming ticks give the same messages, focus and saved data in old and new. The pictures that differ do so by at most 7 color steps, but for a few inside portraits and at dialog edges, where the HTML is the same. No console errors but the ones the 2031 clock causes in old and new alike (the footer's year). The test accounts' saved data is the same as at the start.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-22: **by Claude Sonnet 5.6, medium effort, not Gemini, because the user chose Claude models for now.** One round, no changed behavior found. Fixed: ARCHITECTURE still named `EnemyLine` as shared. Left: `characterSteps`, `characterNow`, `targetFrom`, `shortCount`, `craftCount` and `listWords` have no tests of their own, because this step adds none; the old-and-new comparison covers them. Offered to the user. Its last note, a third `listWords` in Pull savings, is the step 8 item below.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-22: the 23 files went from 4,554 to 4,523 lines. `CharacterPlan.tsx` lost 30, the Materials page 19, `FarmingToday.tsx` 17 and the Planner page 8; `materialPlanner.ts` grew by 31 and `plannerRows.ts` by 15, because the shared pieces live there now. No code file outside the area changed. ARCHITECTURE has the new places.)

   **What changed** (no change in behavior or look):
   - One copy instead of several: a character's ascension and talent steps with the Traveler's rule (`characterSteps`), a plan's label and picture (`planLabel`, `planPicture` in `plannerRows.ts`), "A, B and C" (`listWords`), the week from Monday (`WEEK`), the level caps, the upload's counts by key, a half's enemy list, the gold "✓" words on Endgame (`Ticked`), and one kept set of crafting families and names per cost file (`craftingFor`) in place of two.
   - **The two ideas from earlier steps:** `characterHref` is used by the Planner and Materials pages. The "lowercase letters and numbers" rule is shared by `crafting.ts`, `materialPlanner.ts` and `materials.ts` (`normalizeMaterialKey`, now in `crafting.ts`); `endgame.ts` keeps its own `keyOf` until step 8, because it's for characters and enemies.
   - Plan logic left the component: `characterNow`, `targetFrom`, `shortCount` and `craftCount` moved from `CharacterPlan.tsx` to `materialPlanner.ts`, so today's farming on the overview no longer needs the character page's Plan section.
   - Shorter forms: how a crafted line is built and sorted, "8 ready" on Endgame, who you own on Theater (from `theaterReadiness`, which already knew), the modes table signed out, farming's subtitle, and the open tile's details on Materials. Unused exports are private or gone, and wrong indentation is fixed.

   **Turned down:**
   - **For step 8, since other areas would use them too:** one loader for `useMaterialBag`, `useMaterialCosts` and `useCharacterExtras`; one hook for the server's clock from the wish history's UID (six places); and `listWords` and the key rule in a shared file, with `PullSavings.tsx`'s copy and `keyOf`.
   - The region order from `collection.ts` in place of Materials' own: that list has "Other" in it, which would change where a new region sorts.
   - Reading the bag once for every plan, and other speed-ups: slow spots, listed above.
   - Adding up counts the same way in the planner and in crafting: they treat keys that differ only in capitals differently, so an odd upload would change.
   - `materialName` with a material called "constructor" in a hand-edited upload: it can crash the Materials page, in old and new alike. A fix changes behavior, so it's **offered to the user**.
   - One icon helper for farming's material icons, and lowercasing "Held by" another way: no clearer.
6. **Code cleanup: overview, showcase and build cards** (21 files, 4,416 lines)
   - Covers the Genshin overview, the showcase, build cards and their save dialog, and side art.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-23, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-23: `npm test` 504 of 504, no test touched; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 49,608 comparisons on 247 random accounts, in 55 seconds: the logic, the HTML of the overview, showcase, build cards, save dialog, side art, features sample, public profile and year card, and what random presses, drags and uploads save. Sixteen mistakes put in on purpose were all caught, one of them only in a longer run. On the emulators, signed out and with three test accounts, light and dark, at 375 and 1,280 px (side art at 1,600), with the clock fixed: 1,111 saved views. The HTML is the same but for the time of the last upload, and icons cut off half-way when the network was switched off, in old and new alike; a first round caught some pages still loading, so those were taken again of both versions. All saved card pictures and year cards are the same to the byte, but for one year card with 32 different pixels that came out the same when taken again. The downloaded spreadsheets, the layouts kept in the browser, focus and messages are the same, and so is what's saved to the account. No new console errors. The test accounts' saved data is the same as at the start.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-23: **by Claude Sonnet 5.6, medium effort, not Gemini, because the user chose Claude models for now, 2026-12-22.** One round, no changed behavior found. Fixed: the new `savePicture` had the same name as the profile picture's, so it's `downloadPicture`. Left: `ownedPicks` has no test of its own, because this step adds none; the old-and-new comparison covers it. Offered to the user. Two notes needed no change: the move arrows now stop a line earlier while offline, where they can't be pressed anyway, and the year card's picture is made with one more option that only matters for images with a "?" in their address, which it has none of.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-23: the 21 files went from 4,416 to 4,371 lines. `BuildCardSaveDialog.tsx` lost 18, `BuildCardShaped.tsx` 17, `Genshin.tsx` 6 and `Showcase.tsx` 5; `showcaseBuild.ts` grew by 7. The shared pieces live in three new files, 53 lines, and `YearInReviewCard.tsx`, step 2's file, lost 20. No other file outside the area changed. ARCHITECTURE has the new places.)

   **What changed** (no change in behavior or look):
   - **The three ideas from earlier steps, all done:** the "save as picture" code (`src/lib/downloadPicture.ts`) and the screen-size check (`src/hooks/useFromScreen.ts`) are shared with the year in review; `characterHref` gives the character's address in the build card and the showcase slot; and `shortSlotName` and `isCritStat` are used in both cards.
   - One copy instead of several: the weapon passive's text with its numbers picked out (`src/components/PassiveText.tsx`, was in three files), the constellation diamonds and the weapon's "Lv · R · Base ATK" line of the two cards, the talent names (`TALENTS`, now in `showcaseBuild.ts`), "picks whose character isn't in the upload are empty" (`ownedPicks`), where the pointer is on a part (`zoneUnder`), every part but the art (`TEXT_PARTS`), the overview's "All weapons" and "All materials" link, and the failed-upload messages.
   - Shorter forms: Fill's order, the covering check, how saved layouts are read, each slot's character looked up once, and the move arrows' two functions in one. Props and options nobody passed are gone (a heading level of 4 with its frame rule, the tabs' ids), exports nothing else used are private, and misplaced comments and wrong indentation are fixed.

   **Turned down:**
   - **For step 8, since other areas' files would change too:** one helper for a character's element with the Traveler's pick (in four files here), beside `characterDetails.ts`.
   - Splitting `Showcase.tsx` and the save dialog into smaller parts and hooks: the pieces would need about ten props each, so it only moves code. The same for one state in place of "renaming" and "asking to delete".
   - The year card's own shapes and widths in place of the build card's: the wishes page would load the layout code.
   - `ownEntry` for an element's class: a hand-edited saved element ("constructor") would change the portrait's background.
   - One gear lookup for snapshots, Fill and the showcase: they match the Traveler's gear differently, so saved snapshots would change.
   - One portrait with one fallback, one number format for both cards, and one header for the showcase's two views: they differ a little on purpose or in what's drawn.

   **Found on the way, in old and new alike, offered to the user:**
   - A showcase with a long title (40 letters) makes the page scroll sideways on a phone (375 px) while it's the open one. Seen on the sample on Features.
   - A character newer than the site, with no portrait yet, can't be saved in the four fixed shapes ("The image couldn't be made"). Full works.
   **Small fixes after step 6** (the user said go ahead 2026-12-23; a commit of their own, `72f16e6`, since they change behavior). Five fixes in four boxes, because the tests for `ownedPicks` and for the planner helpers share one:
   - [x] A hand-edited upload with a material called "constructor" no longer breaks names. (2026-12-23: `listedMaterialName` in `crafting.ts` counts only the list's own names; its test covers the plain key and the Suspicious variant.)
   - [x] Tests for `ownedPicks` and the planner helpers `characterSteps`, `characterNow`, `targetFrom`, `shortCount`, `craftCount` and `listWords`. (2026-12-23: 511 tests pass, 7 of them new; the portrait fix below added one more.)
   - [x] A long showcase title no longer scrolls sideways on a phone. Mockup `.mockups/two-small-fixes.html`, question 1; only the sample on Features and home has it, because its grid column grows with its content. (2026-12-23: at 375 px the page is 375 wide, not 541 to 624, on both pages and on a signed-in overview, viewing and editing; also with 40 letters and no spaces on the two sample pages.)
   - [x] All five shapes save for a character with no portrait. Same mockup, question 2. (2026-12-23: the saved files opened and looked at, dark and light, with an N and a W; a portrait that fails to load gives the letter on Full too; at the art part's smallest, 60 × 28, the letter still fits.)
   - **Picks (2026-12-23): 1A** (cut short with "…", one line) and **2B** (the name's first letter in gold). Critique 22 of 32 (Impeccable, two reviewers), nothing above P2. Updated mockup: `.mockups/two-small-fixes-2.html`. Approved to build 2026-12-23 with **3A**, the letter on the Full card too; now and after side by side in `.mockups/two-small-fixes-3.html`.
   - Built, from the critique (`src/components/NameLetter.tsx`): `min-w-0` on the sample's sections (`GenshinFeatures.tsx`, `src/app/page.tsx`); in Edit showcase the title wraps, and both headings get a `title`; the letter without the edge line under it, centered, `aria-hidden`, sized from the part's width and height, from the first whole character of the name in capitals; shown from the first draw when the character isn't in the roster, with `onError` as a backup, because saving draws a fresh copy.
   - Found by the critique, older than these fixes, now step 11: a 40-letter title with no spaces in the empty showcase's heading and the "Delete …?" line (not checked on screen); the small pencil and Delete buttons in Edit showcase on a phone; no backing behind the name when it's moved over the art of a character without splash art.
   - [x] Lint, type check, tests and build pass; the Materials page opens with the hand-edited upload on the emulators. (2026-12-23: 512 tests pass; the page lists the two "constructor" items, no page errors.)
   - [x] The user's test build, then a commit when they say. (2026-12-23: test build served, and the user OK'd the commit.)
7. **Code cleanup: timeline, uploads, downloads and search** (20 files, 4,225 lines)
   - Covers the Timeline page, account history, reading an upload, what changed, the spreadsheet and quick search. From step 1: look at sharing `DAY` between `timeline.ts` and `accountHistory.ts`.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-23, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-23: `npm test` 512 of 512, no test touched; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 35,883 comparisons on 467 random accounts, in two runs of 40 seconds: reading a file, what changed, the timeline points, the account history, the spreadsheet and its file, search, the HTML of the Timeline page's two views, the upload boxes, What changed, the spreadsheet dialog and quick search, and what random presses do, in five languages and six time zones and with odd saved values. Twenty mistakes put in on purpose were all caught, four of them only after the random accounts were given rarer cases. On the emulators, signed out and with three test accounts, light and dark, at 375 and 1,280 px, in New York and Tokyo time, with the clock fixed: the HTML of all 1,420 saved views is the same, but for one spare class that did nothing and the order of one tag's attributes; so are the 8 downloaded spreadsheets, focus, and what the browser keeps. The 130 views taken after uploads, dates-only files, wish imports and the public profile are the same too, but for the real time of the last upload, and what's saved to the accounts is the same but for the server's own time stamp. The pictures that differ do so inside small icons, portraits and text edges, where the HTML is the same. No new console errors. The test accounts' saved data is the same as at the start.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-23: **by Claude Sonnet 5.6, medium effort, not Gemini, because the user chose Claude models for now, 2026-12-22.** One round, every rubric line passed, no changed behavior and nothing to fix. Its one reminder, to name the new files in ARCHITECTURE, is done.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-23: the 20 files went from 4,209 lines (4,225 before step 2) to 4,058. `AccountHistory.tsx` lost 73, `TimelineChart.tsx` 41, the Timeline page 14, `QuickSearchDialog.tsx` 13 and `UploadChanges.tsx` 12; `accountHistory.ts` grew by 5. The shared pieces live in three new files, 138 lines. No other file changed. ARCHITECTURE has the new places.)
   - [x] The user's test build, then a commit when they say. (2026-12-23: on the user's own account, Claude only looking: both Timeline views, the spreadsheet dialog and quick search work, the other Genshin tabs open, no console errors. The user downloaded the spreadsheet (99, 497 and 2,100 rows, as on the overview) and imported a new wish history (4,930 wishes in the file and on the page; its two new 5★s show on the Timeline). "What changed" was seen on the test accounts only. The user OK'd the commit.)

   **What changed** (no change in behavior or look):
   - **The three ideas from earlier steps, all done:** `DAY` is shared by `timeline.ts`, `accountHistory.ts` and both charts; both charts use `MONTHS` from `months.ts`; and `matchKey` starts from `itemKey`, which is the same rule letter for letter.
   - One copy instead of several: the two charts' number lines, base line and month labels (`src/components/ChartAxes.tsx`), the box's measured width (`src/hooks/useBoxWidth.ts`), the number tiles (`src/components/NumberTile.tsx`), a change with its sign (`formatChange`), a history item's name, link and icon (`itemInfo`, was worked out four times), the "C2" tags, "Show 6 more / Show all" (`ShowMore`), and counting how many of each key (`countKeys`).
   - Uses what was already there: `characterHref`, `weaponHref`, `getWeaponRarity`, `isTravelerKey`, `planLabel` in quick search, and `formatOwnedDay(FIRST_DAY)` in place of a typed-out date.
   - Shorter forms: each wish's time is read once instead of three times, characters are read once when counting bad dates, new and gone weapons share one rule, a diamond's or point's hover card is written once, and quick search's material panel reads the account itself. Exports and an option nothing else used are private or gone, and wrong indentation is fixed.

   **Turned down:**
   - **For step 8, since other areas' files would change too:** a small shared date file (`dayOf`, `spreadsheetFileName` and `shortDay` repeat `localDay` and `wishDay`, which live with the wish code); `useBoxWidth` in `WishesPerMonth.tsx`; the full month names, also in `YearInReviewCard.tsx`; and a wish's name to a key, also in `WishStats.tsx`.
   - `poolLabel` from `wishes.ts` for a wish's banner: it crashes on a banner it doesn't know, and a hand-edited wish file can hold one ("constructor") that shows as "Wish" today.
   - `wishDate` for a 5★'s day on the chart: a wish dated February 31 would read differently.
   - One Traveler check in `uploadChanges.ts`: it tells "Traveler" from "traveler", so an odd upload's summary would change.
   - One "save this file" helper with the wish history's download: they let go of the file at different times.
   - Moving the "no date" count into `accountHistory.ts`, and one path builder for both charts' lines: no clearer.

   **Found on the way, in old and new alike, offered to the user:**
   - A hand-edited upload with a character called "constructor" makes the page crash when Download spreadsheet is pressed.
   - Importing paimon.moe's own backup (`paimon-moe-local-data.json`) is refused with the general "isn't a UIGF" message, which doesn't say to use the Excel export instead. The user ran into it on the test build.
8. **Code cleanup: site pages and shared pieces** (55 files, 5,185 lines; 54 and 5,178 when planned, before `src/lib/months.ts` was made)
   - Covers the home, dashboard, About, Contact and Features pages, the header and footer, `src/components/ui`, shared controls, shared hooks and helpers, and `globals.css`.
   - [x] Tidied, with the turned-down findings listed here. (2026-12-24, Claude Opus 5.6: `/simplify` with its four helpers, each finding checked against the code; both lists are below.)
   - [x] Checks pass and the pages look the same. (2026-12-24: `npm test` 512 of 512, with only imports changed in three test files; `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Old and new code gave the same answers in 13,638 random comparisons in three time zones. Of 27 mistakes put in on purpose, 26 were caught, three of them only in a longer run; the last one can't change any answer. On the emulators, signed out and with three test accounts, light and dark, at 375 and 1,280 px, with the clock fixed, 3,122 saved views and notes were compared: 3,044 are the same, but for React's own ids in 103. Another 70 differ, each for a reason found: a tag's attributes in another order; a page caught while loading or in the middle of a log-in redirect, in either set; or a choice left from the page opened before. Views caught too early in the new set were taken again and match, and where the old set was the early one, the same page matches at the other sizes. The last 8, the signed-out "a day" and "a patch" buttons in Pull savings, have only an old picture; both buttons were pressed signed in. Every element's worked-out style on home, About, Features and `/dev/design`, in both themes with all three game themes, is the same but for the fading gray boxes and one list taken before a font had loaded. In the pictures looked at, the ones that differ do so in images still loading or drawn at another size, where the HTML is the same. What's saved to the accounts is the same but for the time of saving. No new console errors, and the test accounts' data is as it was at the start.)
   - [x] Reviewed by the other company's model, and each finding settled. (2026-12-24: **by Claude Sonnet 5.6, medium effort, not Gemini as the plan says, because the user chose Claude models for now, 2026-12-22.** One round, no changed behavior or look. Two small findings: a doubled blank line in `farming.ts`, fixed; and no test for `serverOffsetOf`, offered to the user below, since this step only moves imports in tests.)
   - [x] Line counts after recorded here, and ARCHITECTURE updated. (2026-12-24: the 55 files went from 5,185 lines to 5,150, plus 98 in six new shared files. `globals.css` lost 45 and `InstallApp.tsx` 19; `FilterChip.tsx` grew by 21 and `header.tsx` by 13, because they now hold what other files repeated. With the other areas' files that now use the shared pieces, `src` and `tailwind.config.ts` together are 95 lines shorter. ARCHITECTURE and DESIGN_SYSTEM have the new places.)
   - [x] The user's test build, then a commit when they say. (2026-12-24: the user went through the list below on the test build, said all of it is good, and OK'd the commit.)

   **Playtest on the test build** (ticked only when the user says it's good). Claude looked first, 2026-12-24: signed out, 15 pages at two sizes, and quick search; on the user's account, looking only, Your games, the Genshin tabs, Banners, Pull savings, one weapon filter on and off, a weapon page and About. No errors.
   - [x] Log in, then open Your games: your game card and the top bar look as before.
   - [x] Open the game menu, the account menu and, in a narrow window, the ☰ menu: every link goes to the right page.
   - [x] Switch light, dark and system: the colors change at once, everything stays readable, and the choice is still there after a reload.
   - [x] Open About, Contact and Features: the cards, icons and footer links look right and open the right places.
   - [x] On Characters, Weapons and Artifacts, pick a few filters: the list changes, and "Clear filters" brings everything back. In a narrow window they sit behind a Filters button, and its count is right.
   - [x] Open one character and one weapon: dates owned, materials and costs show as before.
   - [x] Open Wishes and look at History, Banners and Pull savings: the numbers, dates and month chart look right.
   - [x] Open Planner, Materials, Endgame and Timeline: today's farming, the reset times and the dates look right.
   - [x] Press Install app: the browser's own install box, or the steps for your device, show up. Closing it changes nothing.

   **What changed** (no change in behavior or look):
   - One copy instead of several: the "lowercase letters and numbers" rule and a name turned into a key (`itemKey.ts`), days and dates (`dates.ts`), the full month names (`months.ts`), "a, b and c" (`listWords.ts`), the loader for the three data files (`useLazyFile.ts`), `Chip`, the icon card heading on About and Contact (`IconCardHeader.tsx`), the Filters button (`FilterChip.tsx`), and the server's clock from the UID (`serverOffsetOf` in `wishes.ts`, six places). The header's, footer's and home page's repeated links and buttons are each written once.
   - Uses what was already there: `characterHref` in the last three places, `useBoxWidth` in `WishesPerMonth.tsx`, `formatOwnedDay` in `AccountHistory.tsx`, and `rarityText` in the filter chips.
   - `globals.css`: eight colors that always equal another one are set once for every theme, the star shape is written once, and unused chart colors and repeated lines are gone.
   - Gone because nothing used them or they could never matter: `PageShell`'s "flush" panel, two flags in `InstallApp.tsx`, needless filters, and exports only their own file used.

   **Turned down:**
   - One helper for a character's element with the Traveler's pick: there are two different rules, and they differ for a character newer than the site.
   - A hook for the server's clock: a plain function fits better, since some places work it out inside `useMemo`.
   - `shortDay` with `wishDay`: they read odd saved dates differently.
   - **Step 9's files:** `MONTHS` in `offline.ts`, the date labels in `DeleteData.tsx` and `u/[username]`, and a status card shared with `/u`.
   - `IconCardHeader` and the planned games in `GenshinFeatures.tsx`: step 6's file.
   - One `ownEntry`: there are two on purpose. The icon-name table in `utils.ts`: a test checks it.
   - Small or slightly different: `noopSubscribe`, the reduced-motion check, theme and side art storage, `formatWeaponDisplayName` with `formatArtifactSetDisplayName`, the page column classes, where `WEAPON_TYPES` and the element classes live, and skipping `setGameTheme` in production.

   **Deleted after the step** (the user said to if unnecessary, 2026-12-24; a commit of its own): `ui/sheet.tsx` and `ui/scroll-area.tsx` (189 lines), which nothing used since the ☰ side sheet left in Phase 8, with the sheet's own animation rules in `globals.css`, its easing in `tailwind.config.ts` and the `@radix-ui/react-scroll-area` package.

   **Added after the step** (the user said yes, 2026-12-24): a small test for `serverOffsetOf` in `wishes.test.ts`, so there are 513 tests now.
9. **Code cleanup: the risky parts, alone** (59 files, 6,667 lines)
   - Covers logging in and out, sign-up, the account pages, saved offline data, the data contexts and stores, public profiles, `src/proxy.ts`, the API routes and `firestore.rules`. Read "Easy to break in a cleanup" above first.
   - [ ] Tidied, with the turned-down findings listed here.
   - [ ] Checks pass and the pages look the same.
   - [ ] Reviewed by the other company's model, and each finding settled.
   - [ ] Line counts after recorded here, and ARCHITECTURE updated.
   - [ ] After any change to logging out or saved data: `.mockups/wipe-check.cjs` (43 checks) passes on an emulator production build.
   - [ ] If `firestore.rules` changed: the same requests as the last rules check on the emulators (owner read and write, a stranger refused, the username claim) give the same answers, recorded here, and the user publishes the rules.
   - [ ] A full `npm run test:e2e` run passes, covering steps 2 to 9, when the user says to run it.
10. **Planner speed** (asked for by the user 2026-12-23; after the cleanup steps, before the text pass)
   - Every plan goes through the whole bag about four times to match names: the biggest slow spot found, with its measurements in the list above. Read the bag once and keep the result (a `WeakMap` by `materials` in `materialPlanner.ts` and `crafting.ts`). No change in the numbers or the look.
   - [ ] The time for a big bag (1,330 kinds of item, 20 plans; 93 ms before) measured before and after on the same PC, recorded here.
   - [ ] Old and new code give the same plans, totals, crafting and farming lists on random accounts, among them bags with keys that differ only in capitals; mistakes put in on purpose are caught.
   - [ ] `npm test`, lint, the type check and the build pass; reviewed, and each finding settled.
11. **Older small things in the showcase** (added by the user 2026-12-23, found while fixing step 6's leftovers; after Planner speed, before the text pass)
   - They change the look, so a mockup, the user's picks, a critique and their approval come before any code. How each one should look is asked there, not decided here.
   - [ ] A 40-letter title with no spaces stays on the screen at 375 px in the empty showcase's heading and in the "Delete …?" line. Not checked on screen yet, so see first whether it really runs off.
   - [ ] The pencil and Delete buttons in Edit showcase are easy to press with a thumb on a phone.
   - [ ] On a build card in a fixed shape, a name moved over the picture can be read when the character has no splash art (today only cards with splash art put a panel behind the name).
   - [ ] A character with no portrait looks the same on the showcase's small character buttons as on the cards, which have had a gold first letter since 2026-12-23; the buttons still show the gray picture.
   - [ ] Both themes at 375 and 1,280 px, and saved pictures in every shape for the name change; `npm test`, lint, the type check and the build pass; the user's test build, then a commit when they say.
12. **The text pass**
   - [ ] A list of every page and shared component holding text players read, in the order they'll be done, recorded here.
   - [ ] For each page, a before/after list (in `.mockups/copy-pass/`) made with the `humanizer` skill, keeping the copy rules above. The user approves or turns down each line, and the date each page is approved is recorded here.
   - [ ] Only approved lines applied; the e2e specs' expected text updated to match; `npm test`, lint and the type check pass.
   - [ ] Both themes at 375 and 1,280 px on the changed pages, with no sideways scroll or text that no longer fits; reviewed by a fresh subagent against `docs/REVIEW_RUBRIC.md`.
13. **Docs and release**
   - [ ] `PRODUCT.md` updated if its voice or wording notes changed; `CLAUDE.md`'s copy rules updated with any new rule the text pass settled on.
   - [ ] The usual release steps from `docs/RELEASE.md`: security audit (the cleanup touched every route and the rules), README version line, About timeline step "Version 1.7, Month YYYY", `npm version 1.7.0`, tests after the bump, the user's test build, then commit, merge to `main`, tag, deploy, live checks and the GitHub release, each when the user says.

**Done when:** every step above is ticked and the user has approved 1.7 on the test build.

---

## Later

Ideas that came up but aren't scheduled yet:

- **More unit tests.** `parseGood`, CV scoring, the stat helpers and Phase 5's wish logic (UIGF and paimon.moe reading, merging, pity, storage chunks) are covered by `npm test`. Other pure helpers could follow. These are the parts where a silent bug gives users wrong numbers.
- **Per-character artifact scoring**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Honkai: Star Rail and Zenless Zone Zero**, using the `games/{gameId}` structure from Phase 1.
- **Team suggestions on the Endgame tab** (asked 2026-12-17, while checking step 5 on the test build). Clicking a character in a floor's half would show team comps that use them for that floor, built from the player's own ready characters. Phase 11 left team suggestions out on purpose ("No team suggestions"), so this changes that decision. When it's scheduled, settle first: where the teams come from (hand-written per cycle like the suggested elements, KQM's quick guides (the user's preferred source for teams), or a rule from roles and reactions), whether it shows only owned characters or also names ones to build, how Floor 11's shared halves avoid using anyone twice, what it shows on phones (a dialog or a panel under the tile), and the Theater's equivalent if any. A mockup first.
- **Local specialties by region on the Materials tab** (asked 2026-12-17, after the 7.3 upload). Today the Local specialties group is one list in the game's bag order, 61 items across eight regions. It could use the same region shelves as talent books and weapon materials (`byRegion` and `REGION_ORDER` in `src/lib/genshin/materialBag.ts`), with a heading per region in the game's order. The region is already in genshin-db's item type ("Local Specialty (Snezhnaya)") and in the 7.3 add-on's, but `materialBag.json` doesn't keep it yet, so `bagGroup` in `scripts/build-game-data.mjs` would need to write it. A small fix: a mockup first, then the usual checks; when it's scheduled, settle whether search and the group counts change.
- **Security audit run 8 leads** (2026-12-05, both `needs_validation`, details in `~/security-audit-skill/gacha-savior-updated/run-8/NEEDS-VALIDATION.md`): (1) the 100-a-day reset cap can still be drained by someone with about 20 IPs, and a direct Identity Toolkit reset call with the public key may skip the server while App Check is off (an owner check with a test account; App Check on the `app-check` branch would close it); (2) the per-instance route ceiling still multiplies by instance count: using up Firestore's free daily quota takes about 10 warm instances all day, with username login (no daily per-IP cap) the remaining cost; fixes: a daily per-IP cap for login in the same document, or a Vercel Firewall rule on `/api/auth/*`. Not yet planned.
- **A "Logging out…" state** (ship check of 1.6, 2026-12-22): logging out usually takes under a second, but up to 7 when a save is stuck or another tab holds the saved data, with nothing on screen meanwhile. A mockup first.
- **Year in review's browser tab title** (found 2026-12-22, checking Phase 12 on the test build): it says only "Year in review", without "· Genshin · Gacha Savior", since Phase 7. The plain title in `src/app/genshin/wishes/layout.tsx` stops the pages under it from inheriting the template; the Weapons layout shows the fix.
- **The Artifacts "Show" buttons on phones** (found 2026-12-22, the same check): with four-digit counts, like "Unequipped (1,662)", the row sticks out about 11 px past the right margin at 375 px. The page doesn't scroll sideways. A mockup first.
- **Public profile reads and the free daily quota** (security audit run 10, 2026-12-21, `needs_validation`, details in `~/security-audit-skill/gacha-savior-updated/run-10/NEEDS-VALIDATION.md`): anyone may read a public profile, and those reads share Firestore's free daily reads with the rest of the site. 1.6 caches and limits the server's own reads; the browser's read goes straight to Firestore under `firestore.rules`, kept as it is for 1.6. App Check (below) would limit it. The two run 8 leads above were checked again in runs 9 and 10 and stay deferred.
- **Public profiles**: moved to [Phase 11](DESIGN_ARCHIVE.md#phase-11-version-16-crafting-endgame-modes-public-profiles-installable-app) (2026-12-04).
- **"Day One Player" tag**: planned as [version 1.4.1](DESIGN_ARCHIVE.md#version-141-day-one-player-tag) (2026-12-04).
- **Security audit run 4 leads**: moved to [Phase 9](DESIGN_ARCHIVE.md#phase-9-version-14-features) step 1 (2026-11-28).
- **Firebase App Check** (held 2026-11-28, see [version 1.3.1](DESIGN_ARCHIVE.md#version-131-security-fixes)): ready on the local branch `app-check` (commit `c625e08`): Fraud Defense (reCAPTCHA Enterprise) score-based key "Gacha Savior web" in Google Cloud (domain `gacha-savior-updated.vercel.app`), registered in Firebase App Check with a 1-hour token, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` already in Vercel (Production and Preview, Config) and `.env.local`; the debug provider on localhost; the login and reset routes pass the token on; the badge hidden with Google's notice in the footer (option A from `.mockups/recaptcha-footer.html`). It would also close the direct-call half of the reset-email lead from audit runs 3-5 (`reset-password/per-account-cap-does-not-bound-project-email-quota`, kept here by the user's choice on 2026-11-29: anyone can drain the 100-a-day reset budget, or call Firebase's reset endpoint directly with the public key). Turn it on when the site has real users or sees abuse: rebase the branch, register the debug token, ship, watch the metrics for a few days, then enforce for Authentication and Firestore.
- **Rest of the run 3 hardening notes:** a full Content-Security-Policy, and the timing difference between known and unknown accounts on the signed-out routes (a fix: answer at once and send in the background with `waitUntil`, or pad every reply to a fixed time). Also from the 1.2.1 commit review: a stricter per-IP daily limit (or App Check) before a reset counts against the 100-a-day cap, so one person with a few IPs can't pause resets for everyone. Details in the run 3 report outside the repo (`~/security-audit-skill/gacha-savior-updated/run-3/REPORT.md`), since the repo is public. The rest is in [version 1.2.1](DESIGN_ARCHIVE.md#version-121-security-fixes). Done in [version 1.4.2](DESIGN_ARCHIVE.md#version-142-security-hardening) (2026-12-05).

Kept for a later release from the 1.2 ideas list (2026-11-15):

- **Pull savings planner**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Imaginarium Theater roster check**: moved to [Phase 11](DESIGN_ARCHIVE.md#phase-11-version-16-crafting-endgame-modes-public-profiles-installable-app) (2026-12-04).
- **Installable app (PWA)**: moved to [Phase 11](DESIGN_ARCHIVE.md#phase-11-version-16-crafting-endgame-modes-public-profiles-installable-app) (2026-12-04).
- **Banner timeline with your pulls on it**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Achievement checklist** (paimon.moe): ticked by hand, since GOOD exports have no achievements. Big; a maybe.
- **Showcase import by UID** (Enka.Network style): would read the public in-game showcase through a server route, which goes against PRODUCT.md's "the site doesn't connect to game accounts". Only if that rule changes.

## Open questions

1. **Tracking project progress.** Should these phases become GitHub issues once the new repo exists, or stay in this document?
