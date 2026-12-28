# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-12-28

This document describes what comes next for Gacha Savior and how each piece will be built. For how the app works today, see [CLAUDE.md](../CLAUDE.md).

## Goals

1. **Data follows the account.** An upload made on one device shows up on every device the user logs in from.
2. **Genshin goes deeper.** The app moves from showing totals to answering real questions: which artifacts are good, what a character is wearing and how strong their kit is, and how close the user is to pity.
3. **A codebase that can grow.** One shared data layer and working lint, so new features and new games don't keep copying the same code.
4. **Keep the current look** until version 1.3. New pages and features use the same visual style the site has today, or one very close to it (see [UI style](#ui-style)). Version 1.3 ([Phase 8](DESIGN_ARCHIVE.md#phase-8-version-13-redesign)) is the one planned redesign, approved by the user on 2026-11-27; once it ships, the new design system replaces the UI style section.

### Not in scope (for now)

- Honkai: Star Rail and Zenless Zone Zero. The game picker stays, but those games wait until the Genshin work below is done. Phase 1 keeps the data model game-aware so adding them later doesn't need a rewrite.
- Pulling wish history straight from the game's URL. It was considered and set aside (see [Decisions](#decisions)).

## Decisions

| Question | Decision | Why |
|---|---|---|
| Where uploaded data lives | Firestore, under the user's account | Works across devices and survives clearing the browser. |
| Next focus | Deepen Genshin before adding games | Finish one game well first. |
| Genshin features | Artifact analysis, detail pages, wish history tracker | Chosen. A material planner was considered and not included, then added to Phase 6 (2026-11-11). |
| Wish history source | UIGF JSON file import, plus paimon.moe Excel exports | UIGF is the standard format of Snap Hutao and other tools; paimon.moe has no UIGF export, and its Excel file is often the only record older than the game's six months. Both work like the GOOD upload and need no server. |
| Game data (stats, talents, images) | `genshin-db` npm package, extracted at build time | Works offline and is kept up to date (v5.2.18, updated Dec 2026). It's 187 MB unpacked, so it must never be shipped to the browser. |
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
| 1.6.1 | Fixes: a second tab showing only part of the account's data, and black backgrounds on some portraits | 11 | **Done** (2026-12-24, released as v1.6.1) |
| 12 | Version 1.7: code cleanup with `/simplify` (and a Ponytail trial), a text pass with the `humanizer` skill, Planner speed, showcase fixes, About and Features pages | 11 | **Done** (2026-12-25, released as v1.7.0) |
| 1.7.1 | Fixes: stricter wish and Excel imports, safer name lookups, the Wishes links | 12 | **Done** (2026-12-25, released as v1.7.1) |
| 1.7.2 | Package updates: Next.js 16.5.3, `firebase-tools` 16, Genshin 7.3 data from `genshin-db`, small fixes, unoptimized small icons | 1.7.1 | **Done** (2026-12-26, released as v1.7.2) |
| 13 | Version 1.8 ("The Onslaught & Guide Update"): enemy icons without resizing, Excel reader limit + tests, small UI polish + Features card icons, local specialties by region, Stygian Onslaught on Endgame, quick website tutorial, page guides, Privacy/Terms, share image and search basics | 1.7.2 | In progress (steps 1–9 of 10 done) |

---

Finished phases (Phase 0 through Phase 12 and version 1.7.2, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

---

## Phase 13: Version 1.8 ("The Onslaught & Guide Update")

Planned 2026-12-26 on the local branch `phase-13` (created from `main` on 2026-12-26). **Goal:** finish the third Endgame mode (Stygian Onslaught), polish small visual rough edges, group Local specialties by region, and add a short tutorial last so new players see every finished tab cleanly.

### Decisions for Phase 13

- **Version name:** **The Onslaught & Guide Update** (shown beside 1.8 on About, README, and the GitHub release).
- **Order of work:** enemy icons without resizing first (so Stygian's new icons skip Vercel image transforms from day one), then the Excel reader guard + tests, then one shared mockup round for the small UI polish + Features card icons, then Local specialties by region, then Stygian Onslaught (data + view), then the quick website tutorial as the **last feature**, then page guides (added 2026-12-27 as Step 8), then the Privacy and Terms pages with link previews and search basics (added 2026-12-27; now Step 9, and the release is Step 10), then docs and release. *(If 1.8 feels long, Step 4 — Local specialties by region — is the easiest one to bump.)*
- **Stygian Onslaught:** shows bosses, rules, and roster readiness (matching Abyss and Theater, with no team suggestions), covering the top 3 no-repeat difficulties (Menacing, Fearless, Dire). Each season is a hand-written JSON file drafted from the wiki (or pasted by the user if the wiki blocks scripts) and checked by the user against the live game, just like Abyss and Theater.
- **Quick website tutorial:** a short 3–4 step dialog (Next, Back, Skip) covering getting an export, uploading it, and finding the main tabs. Opens automatically once on `/genshin` for signed-in users with no upload yet (never while loading, after a load error, or offline). "Already seen" is stored in `localStorage` on this browser (no `firestore.rules` change), and any close action (Skip, Escape, close button, or finishing) marks it seen. Replayable from the account menu ("Quick guide"), the `/genshin` empty upload box (not Wishes), and `/features` (available to signed-out visitors too).
- **Local specialties by region:** shows all Local specialties under region headings in the game's order with no "Show more" (matching Talent books), keeping the existing "Local specialties (N)" group count unchanged; search still searches across all groups and groups matching local specialties by region (matching Talent books and Weapon materials).
- **Team suggestions** move to **version 1.9** (paired with My teams), after all three Endgame views are settled in 1.8.

**Done when:**

- [ ] All steps 1–10 below are checked off with proof.
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass on the final branch.
- [ ] **User approves the local production test build** and authorizes commit, tag `v1.8.0`, push, deploy, and GitHub release.

### Step 1: Enemy icons without resizing

Serve the ~20 icons in `public/enemy-icons/` directly (matching 1.7.2's `src/lib/smallIcons.ts`), so existing Endgame icons and Stygian Onslaught's new boss icons skip Vercel's image transformations.

- [x] Add `enemy-icons` to `isSmallIcon` in `src/lib/smallIcons.ts`, use it in `EndgameParts.tsx` (keeping dimensions and alt text intact), and add a test case in `smallIcons.test.ts`. *(Checked 2026-12-26: both tests in `smallIcons.test.ts` pass. On the page the 17 icons shown are 32×32 inside the border, with empty alt text as before.)*
- [x] Update `docs/ARCHITECTURE.md` (Endgame enemy icons note) in the same change. *(Checked 2026-12-26: the Endgame note and "Which images are resized" both say enemy icons are served as they are.)*
- [x] Checked on the emulators (light/dark, desktop/tablet/phone, zero console errors) and offline cache behavior verified. *(Checked 2026-12-26 with headless Chrome. Dev server on port 3200: 6 combinations of theme and width, both Show views, 0 console errors, 0 broken icons, no sideways scroll. Only the Abyss view draws enemy icons. Production emulator build: requests go to `/enemy-icons/*.webp`, none to `/_next/image`. With the server stopped and the browser's HTTP cache cleared, all 17 loaded from the service worker.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-26, Gemini Helium Medium, 1 round: pass, no bugs or rule breaks. It re-ran lint, type check and 541 tests.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-26: lint and type check clean, 541/541 tests, real Firebase build passes.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-26: "Everything looks good. Go ahead and commit.")*

**Playtest list** (test build on `localhost:3000`):

- [x] Open Endgame and pick Spiral Abyss. Every enemy that had a picture still has one, sharp and in its box. *(User, 2026-12-26: good.)*
- [x] Switch between light and dark. The pictures look the same as before in both. *(User, 2026-12-26: good.)*
- [x] Make the window phone-narrow (or use your phone's view in the browser tools). Pictures and names still line up. *(User, 2026-12-26: good.)*
- [x] Scroll down to Floor 12. Pictures show up as you scroll, with no broken or empty boxes. *(User, 2026-12-26: good.)*

**Recent decisions (2026-12-26):** Step 2 runs on Gemini Neon (Medium) in a new thread, so Claude reviews it. Only the Spiral Abyss view draws enemy icons, so Stygian's boss icons need their own check in step 6.

### Step 2: Excel reader limit + unit tests

Add the extra guard noted in the 1.7.1 ship check to the paimon.moe Excel reader and add unit tests covering it (plus any pure helpers touched in 1.8). Details outside the repo (`~/security-audit-skill/gacha-savior-updated/ship-check-1.7.1/`, `claude-final.md`).

- [x] Guard implemented in the Excel reader with a clear user-facing error message when exceeded. *(Checked 2026-12-26: `MAX_XLSX_ENTRIES = 1_000`, `XlsxLimitError`, and zip bounds checks added in `src/lib/xlsx.ts`; `src/app/genshin/wishes/page.tsx` shows the humanized, user-approved message `"This Excel file is too large for a wish history export. Check that you chose the paimon.moe file, or export it again and import the new file."` with 0 console errors. Verified on the emulators on port 3200 with `copytest` importing `wishes-paimon.xlsx` and a 1,001-entry `.xlsx` across light/dark and 1280/768/375 widths, 0 console errors, no overflow.)*
- [x] Unit tests added and passing in `npm test` (valid files still import cleanly; oversized/edge input is rejected cleanly). *(Checked 2026-12-26: `src/lib/xlsx.test.ts` covers `XlsxLimitError` across all limits, 1,000 vs 1,001 zip entries, empty zips, and truncated directory/name/local/data records; 542/542 tests pass.)*
- [x] Docs updated in this step if any documented behavior changes. *(Checked 2026-12-26: `docs/ARCHITECTURE.md` updated for the 1,000-entry limit, `XlsxLimitError`, error wording, `xlsx.test.ts`, and `e2e/wishes.spec.ts`; `e2e/wishes.spec.ts` updated with an over-limit test case, not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-26, Claude Sonnet 5.6 Medium, 1 round: PASS. Folded in minor findings 1 and 3: added 3 bounds-check tests and dropped the timing assertion in `xlsx.test.ts`.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(Checked 2026-12-26: lint clean, type check clean, 542/542 unit tests pass, production build passes.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-26: "All look good".)*

**Playtest list** (test build on `localhost:3000`):

- [x] Open `/genshin/wishes` while signed out and confirm the sample wish history loads cleanly in light and dark mode. *(User, 2026-12-26: good.)*
- [x] Log in (or use your signed-in account on `localhost:3000`), open `/genshin/wishes`, and verify your saved wish history still shows normally. *(User, 2026-12-26: good.)*
- [x] (Optional) Re-import a normal paimon.moe `.xlsx` export to confirm valid files still import cleanly without errors. *(User, 2026-12-26: good.)*
- [x] Confirm the new error wording reads naturally: *"This Excel file is too large for a wish history export. Check that you chose the paimon.moe file, or export it again and import the new file."* *(User, 2026-12-26: good.)*

**Follow-up: files that share one block** (user's request, 2026-12-26). Step 2's reviewer noted that the 1,000-entry limit makes the slow case smaller but doesn't remove it. A made-up 9 MB file with 1,000 entries sharing one block took 26 seconds to refuse.

- [x] `src/lib/xlsx.ts` refuses a zip whose files add up to more than the zip itself, and normal files still import. *(Checked 2026-12-26: the same 9 MB file is refused in 0.05 seconds, timed in Node. The new test in `xlsx.test.ts` fails on the old reader and passes on this one; the sample `wishes-paimon.xlsx` still reads.)*
- [x] `docs/ARCHITECTURE.md` updated; lint, type check, unit tests and build pass. *(Checked 2026-12-26: 543/543 unit tests, the rest clean. E2E not run. Small fix, so no fresh reviewer.)*
- [x] **User re-imports a normal paimon.moe `.xlsx` on the local test build and approves the commit.** *(2026-12-26: "It works", then approved the commit.)*

**Slop audit cleanup** (user's picks from the report, 2026-12-26: groups 1 to 3, both bug fixes, and the plan move). No change to what players see.

- [x] Removed the finished `scripts/migrate-usernames.mjs` with its two npm commands and doc lines (it's in git history), the second zip writer in `xlsx.test.ts`, six repeated unit tests and one loop that couldn't fail. *(Checked 2026-12-26: a search finds the script's name only in this doc and the archive; Gemini Neon confirmed another test covers each removed one.)*
- [x] The broken-JSON check in `wishes.test.ts` compares the real error message, and `fetch-splash-art.mjs` deletes old pictures only after the new list is saved. *(Checked 2026-12-26: `wishes.test.ts` passes; the script was read, not run.)*
- [x] `PlanSummary` and `CRAFTING_NOTE` moved from `CharacterPlan.tsx` to `src/components/PlanSummary.tsx`. The weapon page still loads character data through `Stars` in `CharacterGameInfo.tsx`. *(Checked 2026-12-26: type check and build pass, and the text shows on the test build.)*
- [x] One test each in the `timeline`, `upload` and `wishes` specs logs in by username. *(Counted 2026-12-26: 9 username logins in the whole suite, and the limit is 10 a minute, so new tests should log in by email. E2E not run.)*
- [x] Lint, type check and unit tests pass. *(Checked 2026-12-26: 537/537, six fewer than 543. The production build passes too.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-26: at the user's request, Claude looked at the Planner, Xianyun and Oathsworn Eye pages on their account, without changing anything; the plan sentence and notes show. The user then approved the commit.)*

**Left from the audit, not picked:** props that never vary (`wide` in `CharacterScore.tsx`, `className` in `BuildCardShaped.tsx`), small test setup repeats, `./src/pages` in `tailwind.config.ts`, three repeated e2e steps, `craftState` (only tests use it), the download code repeated in four icon scripts (with step 5), the leftover click handler in `GenshinFeatures.tsx` (with step 3), and the extra reloads in `install.spec.ts` (after 1.8).

**Recent decisions (2026-12-26, for step 3 on):**

- The cleanup is committed as `257de17`, not pushed. Gemini Neon reviewed it: pass, nothing must-fix.
- When a test build is ready, the agent opens `localhost:3000` in the in-app browser, where the user is usually signed in to their real account, and does the checks by looking only. The user gets a playtest list of just what's left for them, and still approves every commit.
- Not picked, so ask first: removing the `wishesView` click handler in `GenshinFeatures.tsx` while step 3 edits that file (point "Open Wishes" at `/genshin/wishes?view=history`).

### Step 3: Small UI polish bundle + Features card icons

One shared tabbed mockup round covering five small visual fixes before the tutorial is built: (a) active tab diamond overlapping the tab word when the Genshin tab bar scrolls sideways, (b) Artifacts "Show" buttons overflowing ~11 px on 375 px phones, (c) a "Logging out…" visible wait state during slow sign-outs, (d) replacing `/placeholder.svg` with `NameLetter` + `useNoPortrait` in these two places (`ShowcaseSlot.tsx`, `src/app/dashboard/page.tsx`), and (e) small icons beside each link on the Features page cards (`src/components/GenshinFeatures.tsx`).

**The user's picks (2026-12-26, from `.mockups/ui-polish.html`):**

- **1 Tab diamond: A.** The tabs keep their full 44 px and a thin gold scrollbar sits under them, only when the row scrolls. The cause: Windows' scrollbar took 15 px of the row and pushed the diamond onto the word.
- **1b: Scroll to it.** Opening a page whose tab is off to the side scrolls the row so the tab shows.
- **2 Show buttons: A.** On phones, the count sits under each word and the four buttons share the full width. *(Measured on the emulators: the buttons need up to 339 px with counts in the thousands. A 375 px phone has 343, so they fit; a 360 px phone, or 375 px with a desktop scrollbar, has 328, which is the 11 px.)*
- **3 Logging out…: A,** a box in the middle that covers the page. **3b:** only after 0.4 seconds, so a quick log out shows nothing.
- **4 Missing portraits: A.** The letter at 45% of the tile, as on the build cards.
- **5 Features icons: A.** Each link gets its page's icon before it.
- **5b: Remove** the `wishesView` click handler, and point "Open Wishes" at `/genshin/wishes?view=history`.

**Critique (2026-12-26, 27/36;** Claude Sonnet 5.6 on the design, Gemini Helium on the scan, which found nothing). The user accepted all eight fixes:

- **Log out box:** it always closes when a log out fails or no page can load (F3), blocks the page from the click on while the box itself waits 0.4 s (F2), is a real dialog with no ✕ that Escape doesn't close (F4), and with reduced motion its ring fades instead of spinning (F5).
- **Tab scrollbar:** `rail-gold` at 60%, since `rail-line` is only 2.74:1 in light mode (F7), styled for browsers with and without `::-webkit-scrollbar` (F9).
- **Letters:** the hub's showcase tiles keep the character's name for screen readers (F1).
- **Show buttons:** the signed-out row gets the same layout (F10).
- **"Get the spreadsheet"** keeps the spreadsheet icon (F12).

Left for later by the user: a message when a log out fails, and the box in other open tabs. Not recommended, so left out: hover names on the hub's portrait row, and letters in the six other files that use `/placeholder.svg`.

- [x] **Tabbed mockup built, user picks recorded, design critique run and fixes folded in, and user approves the whole mockup.** *(2026-12-26: approved in chat.)*
- [x] All five items built using Codex tokens; verified on the emulators in light/dark at 375 px, tablet, and desktop, with reduced motion and zero console errors. *(Checked 2026-12-26 in Chrome with real scrollbars at 360, 375, 768 and 1280 px in both themes: no console errors, no sideways scroll. The tabs keep 44 px and Endgame scrolls into view; slow, quick and failed log outs behave, and the box keeps keyboard focus. Fixed on the way: the box vanished when the top bar was drawn again mid log out, so it's in the root layout. Not checked: Firefox and iPad.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (E2E not run unless asked). *(2026-12-26: `offline.spec.ts` checks the slow log out, `pages.spec.ts` the tabs, the Show buttons and the "Open Wishes" link, with no new logins. E2E not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-26, Gemini Neon (Medium): every line that applies passes. Fixed: the box could stay up if another tab was logging out as the connection dropped, so it closes after 15 seconds. Left: focus after a failed log out that can't reload, and the page showing for a moment before a failed log out reloads.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-26, after the last code change: 537/537 unit tests.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-26: "all look good. commit". Claude had looked at Your games, Artifacts, Endgame and Features on the user's account first, without changing anything. The commit also carries the new Step 8 plan in this file.)*

**Playtest list for step 3 (test build, `localhost:3000`):**

- [x] **Log out** from the account menu. A quick log out just goes to Log in. If it takes longer, "Logging out…" shows in the middle until Log in opens. Then log back in.
- [x] **Log out with no connection** (turn Wi-Fi off, or F12, Network, Offline). It asks first; press Log out. Log in should open with no box left over. Reconnect and log back in. *(The user's screenshot shows Log in, offline, with no box.)*
- [x] **Narrow the window** to about 700 px on a Genshin page. The tabs get a thin gold scrollbar and the diamond stays under the word. Open Endgame: its tab should be in view. Does the scrollbar look right to you?
- [x] **Look at Features.** Do the icons suit their links?
- [ ] **Optional:** look at the tabs in Firefox or on an iPad. An iPad hides the scrollbar until you scroll.

### Step 4: Local specialties by region on Materials

Group all Local specialties on `/genshin/materials` under region headings in the game's order with no "Show more" (matching Talent books), keeping the "Local specialties (N)" chip count and flat search unchanged.

**The user's picks (2026-12-27, from `.mockups/materials-local-regions.html`):**

- **1 Region headings: A.** Plain region name (`Mondstadt`, `Liyue`, …), matching Talent books' heading style with no "Show more".
- **2 Tile detail strip: A.** Include the region on the subtitle line (`Local specialties · Mondstadt`).

**Critique (2026-12-27, Claude Sonnet 5.6 Medium):** picks 1A and 2A hold up. The user accepted all four fixes (skipping a second mockup render):

- **Search results:** group matching Local specialties by region while searching, matching Talent books and Weapon materials.
- **No waiting on `costs`:** shelve Local specialties as soon as `materialBag.json` loads (`byRegion` accepts `MaterialCosts | null`).
- **Fallback heading:** use `"Other region"` (sorted last) if a local specialty has no region in game data, instead of `"Not from a domain"`.
- **Heading levels:** keep existing `h3`/`h4` in `MaterialDetail` to match Talent books.

- [x] **Mockup built, user picks recorded, design critique run and fixes folded in, and user approves the whole mockup.** *(2026-12-27: picks 1A and 2A recorded, Claude Sonnet 5.6 Medium critique run, all 4 fixes accepted, approved in chat.)*
- [x] `scripts/build-game-data.mjs` writes each local specialty's region into `materialBag.json`, and `src/lib/genshin/materialBag.ts` (`byRegion`, reading the new region field since local specialties have no farming domain) groups them in `REGION_ORDER` with unit tests in `materialBag.test.ts`. *(Checked 2026-12-27: `npm run data:genshin` changed only the 63 local specialty entries in `materialBag.json`, adding each region as a 4th field; `byRegion` accepts `MaterialCosts | null`; all 13 tests in `materialBag.test.ts` pass.)*
- [x] `/genshin/materials` renders all Local specialties by region with tile details opening cleanly under each row; verified on the emulators (light/dark, phone/tablet/desktop, zero console errors). *(Checked 2026-12-27 in Chrome on port 3200: plain region headings in game order, 0 "Show more" buttons, detail strip opens under its row with `Local specialties · <Region>`, Escape returns focus to the tile, search groups matching local specialties by region, `?item=windwheelaster` opens directly; 6 theme/width combinations + reduced motion all have 0 console errors, 0 sideways scroll, and 0 broken icons.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (E2E not run unless asked). *(Checked 2026-12-27: updated `/genshin/materials` and `materialBag.json` in `docs/ARCHITECTURE.md`, and added local specialty region + search assertions to `e2e/materials.spec.ts`. E2E not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-27, Claude Sonnet 5.6 Medium, 1 round: PASS, zero bugs. Folded in its 2-line E2E suggestion to assert region headings during search.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(Checked 2026-12-27: lint clean, type check clean, 539/539 unit tests pass, production build passes.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-27: "everything does look good", "Go ahead and commit". Checked visually on `localhost:3000` on the user's account: all 8 regions Mondstadt through Snezhnaya render with 0 console errors and `Calla Lily` detail shows `Local specialties · Mondstadt`.)*

**Playtest list for step 4 (test build, `localhost:3000`):**

- [x] Open `/genshin/materials` and click **Local specialties**. Confirm all 8 regions (Mondstadt through Snezhnaya) look right in light and dark mode with no "Show more" button. *(User, 2026-12-27: good.)*
- [x] Click a specialty tile (including in a narrower/phone window) and check that its detail strip opens cleanly under its row and shows `Local specialties · <Region>`. *(User, 2026-12-27: good.)*
- [x] Search for a specialty (e.g., `lily` or `flower`) and check that matching local specialties group cleanly under their region headings. *(User, 2026-12-27: good.)*

### Step 5: Stygian Onslaught season data + readiness helper

Add hand-written season data under `src/data/genshin/stygian/<start day>.json` and pure readiness helpers in `src/lib/genshin/endgame.ts`, covering the top 3 no-repeat difficulties (Menacing, Fearless, Dire), bosses, rules, and suited elements (no team suggestions).

- [x] File shape defined: shared season `start`/`end` (confirm exact reset time against `endgame.test.ts`'s 04:00 rule), 3 bosses with suited `elements` and a `why` (labeled as the site's picks), and per-difficulty fields (name, boss level, rules, including whether weapons/artifacts also cannot repeat). *(Checked 2026-12-27: `StygianSeason`, `StygianBoss`, and `StygianDifficulty` added in `src/lib/genshin/endgame.ts`; `stygian/` allows real `HH:MM:SS` server timestamps while `abyss/` and `theater/` keep `04:00:00`.)*
- [x] Current Stygian Onslaught season drafted from the wiki (or pasted by the user) into `src/data/genshin/stygian/<start day>.json` and imported in `src/lib/genshin/endgameData.ts`. *(Checked 2026-12-27: Season 14 "Frostblade Clash" drafted in `src/data/genshin/stygian/2026-12-23.json` and exported via `STYGIAN_SEASONS` in `src/lib/genshin/endgameData.ts`.)*
- [x] **User checks the season file against the live game (dates, reset time, bosses, rules, difficulties, suited elements).** *(Checked 2026-12-27: user confirmed the `2027-01-26 04:00:00` end date, set Battlefield 1's elements to `Cryo`, `Electro`, `Anemo`, and approved the remaining bosses, levels, rules, and Battlefields 2–3 elements.)*
- [x] Extend `scripts/fetch-enemy-icons.mjs` to read `stygian/` alongside `abyss/` and `theater/`, and run `npm run icons:enemies` to fetch any missing boss icons into `public/enemy-icons/` and update `enemyIcons.json`. *(Checked 2026-12-27: `npm run icons:enemies` saved 2 new icons — `chimericshellspinner.webp` and `battlehardenedglacialwolf.webp` — 20 already there, 0 missing; `enemyIcons.json` updated; both served as `image/webp` on the local production build.)*
- [x] Pure readiness helper added to `src/lib/genshin/endgame.ts` using a real 3-team assignment check (4 different level 80+ characters per boss matching its suited elements, nobody used twice), with unit tests in `endgame.test.ts` (including a case where bosses share overlapping elements) and `src/data/genshin/endgame.test.ts`. *(Checked 2026-12-27: `stygianReadiness` uses augmenting-path bipartite matching (`maxPlaceable`), plus `stygianThinSpots`; 548/548 unit tests pass, including overlapping elements, a 2-boss bottleneck, and an augmenting-path reassignment case.)*
- [x] `docs/ARCHITECTURE.md` updated in this step. *(Checked 2026-12-27: updated Endgame data, Enemy icons, and Unit tests in `docs/ARCHITECTURE.md`, plus `README.md` credits and `CLAUDE.md`.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(Checked 2026-12-27: Claude Sonnet 5.6 Medium, 1 round: PASS, zero must-fix bugs; folded in all 5 minor suggestions including the augmenting-path test and clearer Exalted Ones wording.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(Checked 2026-12-27 after review fixes: lint clean, `tsc --noEmit` clean, 548/548 unit tests pass, production build passes.)*
- [x] **User approves the commit.** *(2026-12-27: approved in chat after checking the local production build on `localhost:3000`.)*

### Step 6: Stygian Onslaught view on Endgame modes

Add Stygian Onslaught as the third choice in the `/genshin/endgame` `Segmented` switch beside Spiral Abyss and Imaginarium Theater, showing bosses, rules, roster readiness, and a clear "no season on file" state when no file covers today.

**The user's picks (2026-12-27, before `.mockups/stygian-onslaught.html`):**

- **1 Difficulties & rules: A.** Shared rules in the top `.frame` plus a compact Menacing / Fearless / Dire `.ledger` table comparing boss level and per-difficulty differences (stacked rows on phones).
- **2 Boss cards: A.** Stacked full-width cards for Battlefields 1 to 3 (`#battlefield-1`..`#battlefield-3`), each with boss icon, name, suggested elements, and its element groups laid out in columns on desktop.
- **3 Readiness summary: A.** Match Abyss's summary block in the top `.frame`: headline (`✓ 12 ready` or `N of 12 ready`), one jump-link row per battlefield with its ready count, and a `Few ready:` line for thin elements.
- **4 Phone `Segmented` switch: A.** Full-width 3-column grid on phones (two-line centered labels), single-row `Segmented` switch on tablet and desktop.
- **5 Boss mechanics: A.** Collapsible "Boss mechanics" toggle on each battlefield card (closed by default, opens to show Menacing mechanics and Fearless & Dire changes, verified against the user's in-game screenshots for all 3 bosses).

**Critique (2026-12-27, Claude Sonnet 5.6 Medium):** folded in the five recommended fixes (clear `N of 4 ready` short-boss badges + shared-pool reason line, uncramped phone boss header, no-repeat reminder + same-elements note, reworded Boss 2 `why`, and Codex `.ledger` / `ElementGroup` / `Ticked` / centered phone `Segmented` / jump-link conventions).

- [x] **Mockup built, user picks recorded, design critique run and fixes folded in, and user approves the whole mockup.** *(2026-12-27: `.mockups/stygian-onslaught.html` built and verified at 0 console errors; Claude Sonnet 5.6 Medium critique run and fixes folded in; verified boss mechanics added for all 3 bosses; user approved in chat: "the mockup does look good. i approve".)*
- [x] Copy reviewed through Claude Sonnet 5.6 (Medium) with the `humanizer` skill. *(2026-12-27: all new/updated copy across `/genshin/endgame`, `StygianView`, `2026-12-23.json`, `GenshinFeatures.tsx`, and `src/app/about/page.tsx` reviewed and tightened; fixed end date display to `fileDay(season.end)`.)*
- [x] View built in `src/components/EndgameViews.tsx` and `/genshin/endgame`; update the Endgame page intro line, the Endgame Features card, and the README line (all currently name only Abyss and Theater). Signed-out, no-upload, active-season, and no-season-on-file states verified on the emulators (light/dark, phone/tablet/desktop, reduced motion, zero console errors). *(Checked 2026-12-27 on port 3200 emulators in Chrome: all 4 states × light/dark × 375/768/1280 px + reduced motion passed with 0 sideways overflow, 0 app console errors, and all 3 boss icons served directly from `/enemy-icons/*.webp`; README line 11 already says "Endgame modes" generically and line 48 already names Stygian Onslaught, updated to mention mechanics; About credit and `PRODUCT.md` updated too.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (E2E not run unless asked). *(Checked 2026-12-27: `docs/ARCHITECTURE.md` updated for `StygianView`, `EnemyIcon`, phone 3-column `Segmented`, and boss mechanics; `e2e/endgame.spec.ts` updated for Stygian active, no-season-on-file, and signed-in readiness; E2E not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-27, Claude Sonnet 5.6 Medium, 1 round: flagged 3 must-fixes (`NothingOnFile` Stygian end date, `PRODUCT.md`, and `ARCHITECTURE.md` About credit note) plus 6 minor suggestions; folded in all 3 must-fixes and minors 1, 2, 3, and 5.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(Checked 2026-12-27 after review fixes.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-27: "looks god. commit".)*

**Playtest list for step 6 (test build, `localhost:3000`):**

- [x] Open `/genshin/endgame` and switch to **Stygian Onslaught**. Check that Season 14 *Frostblade Clash*, the Menacing / Fearless / Dire table, your 12-character readiness summary, and all three bosses look right in light and dark mode. *(User, 2026-12-27: good.)*
- [x] Click **Show boss mechanics** on any battlefield card and verify the Menacing and Fearless & Dire bullets read clearly. *(User, 2026-12-27: good.)*
- [x] Narrow the window to phone width (~375 px) and confirm the 3-mode switch (`Spiral Abyss` / `Imaginarium Theater` / `Stygian Onslaught`), the stacked difficulty list, and the boss cards line up with no sideways scroll. *(User, 2026-12-27: good.)*
- [x] Check `/features` (Endgame modes card) and `/about#credits` (Genshin Impact Wiki credit) to confirm the updated wording reads naturally. *(User, 2026-12-27: good.)*

### Step 7: Quick website tutorial for new players

Built **last** so it accurately reflects every finished tab. A short 3–4 step Codex dialog (Next, Back, Skip) covering getting an export, uploading it, and finding the main tabs. Opens automatically once on `/genshin` when signed in with no upload yet (never while loading, after a load error, or offline). "Already seen" is stored in `localStorage` on this browser; Skip, Escape, the close button, and finishing all mark it seen. Replayable from the account menu ("Quick guide"), `/genshin`'s empty `UploadDropZone` (not Wishes), and `/features` (for both signed-in and signed-out visitors).

**The user's picks (2026-12-27, before and on `.mockups/quick-guide.html`):**

- **Steps:** three. 1 Get your export, 2 Upload it, 3 Find your way around (the nine tabs, each with a short line: **A** list).
- **Progress:** **A**, three diamonds and "Step 1 of 3".
- **Phones:** **1**, a centered dialog, like Install app.
- **Account menu:** **A**, "Quick guide" under Profile.
- **Upload box:** a button inside the "How do I export my account?" panel, **A** as a text link under the steps.
- **Features page:** a button under the intro line.
- **Seen flag:** remembered per account in this browser, and kept after logging out.
- **Links:** the guide links the tools and formats it names (Inventory Kamera, Irminsul, paimon.moe, UIGF).

**Critique (2026-12-27, Claude Sonnet 5.6 Medium, two reviewers, 24/36):** the user took all eight fixes. Step 3 no longer says "top bar" (false outside Genshin pages); step 2 names **Upload new export**; step 1 explains "export", says it takes a PC, and gives Irminsul's start order (before logging in to the game, per its README); focus starts on the step title and each step is announced; a tap outside doesn't close the guide; the close button gets a 44 px tap area. The user also chose:

- **Last button:** "Upload my export" (logged in, no upload), "Create account" (logged out), "Done" (has an upload).
- **Upload panel and home page:** the same Irminsul start order, with links.

- [x] **Mockup built, user picks recorded, design critique run and fixes folded in, and user approves the whole mockup.** *(2026-12-27: `.mockups/quick-guide.html`; picks above; two-reviewer critique, all 8 fixes in, 1,152 combinations with no overflow; the user answered "Approve, build it".)*
- [x] Copy reviewed through Claude Sonnet 5.6 (Medium) with the `humanizer` skill. *(2026-12-27: the guide's, upload panel's and home page's wording drafted and reviewed with `humanizer` by Sonnet 5.6 Medium, then shown in the mockup.)*
- [x] Tutorial dialog, guarded auto-open trigger, `localStorage` seen flag, and all three replay triggers built and keyboard/screen-reader verified on the emulators (light/dark, phone/tablet/desktop, reduced motion, zero console errors). *(2026-12-27, port 3200 emulators, headless Chrome: opens once for a new account, not on the dashboard, after reload, with an upload, offline or after a load error; a tap outside leaves it open; focus lands on each step title and returns to the panel link, account button, Features button, `#main` or "choose a file"; flag kept after logout; 375/768/1280 px × light/dark, signed out and signed in (with reduced motion): no sideways scroll, no dialog scroll, no console errors except the two expected from the deliberately broken save. Screen reader behavior checked by focus and accessible names, not with a real screen reader.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (including shared E2E helpers so the auto-opening dialog does not block signed-in-no-upload specs; E2E not run unless asked). *(2026-12-27: new "Quick guide" section; `logIn` marks the guide seen; `e2e/guide.spec.ts` added. E2E not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-27, Gemini Neon Medium, 1 round: pass, 0 must-fix, 2 minor, both fixed: a logged-out visitor opening the guide before the login was read got the logged-in wording, and one line in `ARCHITECTURE.md`.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-27, after the review fixes: lint and type check clean, 552/552 tests, build passes.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-27: chose "Commit it, then add visuals". The playtest list below is still open.)*
- [x] **Visuals follow-up** (the user's request, 2026-12-27; two-reviewer critique 24/36, all 7 fixes in, approved "Approve, build it"; built and checked on port 3200 emulators at 375/768/1280 px in light and dark: the upload box, Upload new export, top bar and ☰ are lit with the arrow on them; drawings on Features, offline and in a 520 px tall window; drops ignored; no console errors. Gemini Neon Medium review: 1 must-fix, the ring and arrow staying put after going offline or pressing Back, fixed; e2e spec extended, not run): mock up both "arrows pointing at the real page" and "drawings in the dialog", the user picks, critique, approval, then build and check. *(2026-12-27, `.mockups/quick-guide-visuals.html`: the user picked **the mix**: a drawing on step 1; on the Genshin overview, steps 2 and 3 point at the real upload box (or Upload new export) and the top bar (☰ on phones); opened elsewhere or logged out, they show drawings instead.)*

**Playtest list for step 7 (test build, `localhost:3000`).** Claude had opened the guide from the account menu on the user's account, walked all three steps, closed it and checked Features, without changing anything.

- [x] Open your account menu, press **Quick guide**, and read all three steps. Does the wording feel right?
- [x] In the guide, open the Inventory Kamera, Irminsul, paimon.moe and UIGF links. Each opens the right site in a new tab.
- [x] Open `/features` and press **Quick guide** under the intro. It looks right there.
- [x] Narrow the window to phone width (~375 px) and open the guide again. All nine tabs fit and nothing scrolls sideways.

The user confirmed on 2026-12-27 that "everything looks good" covered these four.

**Playtest list for the visuals.** On 2026-12-27 Claude opened the guide on the user's account at 1280 px: step 2's arrow pointed at Upload new export, step 3's at the top bar, and Features showed the step 1 drawing. Nothing was changed. The user answered this list with "everything looks good. commit" the same day.

- [x] On the overview, open **Quick guide** and press Next twice. The lit part and the arrow on steps 2 and 3 are clear, not distracting.
- [x] Do the same at phone width. Step 3 lights the ☰ button and the arrow reaches it.
- [x] Switch to the light theme and check steps 2 and 3 again.
- [x] On `/features`, open the guide and go through it. The drawings help, and the upload drawing matches what you'd see.

### Step 8: Page guides

Added 2026-12-27 at the user's request, to follow Step 7: short 3-step guides for **Wishes, Planner, Artifacts and Endgame**, reusing the Quick guide's Codex stepped dialog (diamonds, Next/Back/Skip, focus on step title, tap-outside ignored, spotlight ring + curved arrow when the pointed-at control is visible on screen, simple theme-colored drawings as fallback).

**Decisions (2026-12-27):**

- **Trigger:** a quiet **Guide** button at the end of the title row (`PageShell` `actions`) on all four pages, shown in every state (signed in, signed out, and no upload yet; falling back to drawings when pointed-at controls aren't on screen).
- **Auto-open:** never. Players open a page guide only when they press **Guide**. No `localStorage` "seen" flag.
- **Reuse:** extract a shared stepped guide dialog shell from `QuickGuide.tsx` so `QuickGuide` and the four page guides share the spotlight ring, curved arrow, focus management, keyboard/screen-reader behavior and diamonds.
- **Existing inline help:** keep the Wishes export panel ("How do I export my wish history?"), Pull savings "How to use Pull savings" fold-out, and Artifacts Cleanup "What the reasons mean" fold-out as-is. Page guides cover the big picture and point to those fold-outs for details.
- **Out of scope:** no guides on Overview, Characters, Weapons, Materials, or Timeline.
- **Four 3-step outlines:**
  - **Wishes:** (1) Import your history (paimon.moe `.xlsx` or UIGF `.json`, links to both; older pulls stay past 6 months) → (2) Switch views (points at History / Banners / Pull savings + mentions Year in review) → (3) Update or back up (re-importing adds only new pulls; Download saves a UIGF file).
  - **Planner:** (1) Add a character or weapon (points at Add character / Add weapon; compares against your uploaded bag) → (2) See what you're short on (combined totals, crafting, and Farming today) → (3) Pause or tweak plans (toggle plans on/off without removing them, or edit targets).
  - **Artifacts:** (1) Four ways to browse (points at Equipped / All / Unequipped / Cleanup) → (2) Filter and read Crit Value (set, slot, main stat, score tiers, lock status) → (3) Clean up extras safely (Cleanup spots fodder; Keep marks protect pieces; points to "What the reasons mean" for the rules).
  - **Endgame:** (1) Pick a mode (points at Spiral Abyss / Imaginarium Theater / Stygian Onslaught) → (2) Check who is ready (matches your uploaded characters' levels and elements to the current rotation) → (3) Reset times and fresh data (uses your wish UID's server clock when known; re-upload after leveling characters).
- **Mockup picks (2026-12-27, `.mockups/page-guides.html`):**
  - **1 Guide button:** **A** (Outline button with `?` icon in `PageShell` `actions`).
  - **2 Pointing:** **A** (One key spot per page points with an arrow when visible — Wishes views, Planner add buttons, Artifacts show row, Endgame mode row; other steps and hidden/disabled/tight states show fallback drawings).
- **Critique (2026-12-27, Claude Sonnet 5.6 Medium):** the user took all 12 fixes (High 1–6 and Medium 7–12): signed-out Wishes shows `SampleWishes` with live switch and signed-out copy for steps 1 and 3; state-aware copy across signed out, no upload and with data; exact labels (**Add a character**, **Add a weapon**, **Import a newer export**, **Everything still needed**, **Year in review** in import bar, Artifacts **All**/**Unequipped** filter and sort while **Equipped** searches); 44 px phone tap targets (`min-h-11 sm:min-h-9` on Guide, `min-h-11 sm:min-h-10` on dialog buttons); 13 px SVG drawings with descriptive `aria-label`s, re-laid boxes, `bg-primary` active segments, and cleaned-up Planner/Endgame art; `aria-haspopup="dialog"` and focus return to Guide; tight `data-guide` targets (wrapping only Planner's two Add buttons and adding `data-guide` to `Segmented`); skip pointing on disabled controls (signed-out Artifacts, offline/`MAX_PLANS` Planner). The user also chose:
  - **Phone title row:** icon-only 44×44 `?` button below `sm` (labeled "Guide" for screen readers).
  - **Visible enabled controls:** point at any visible, enabled control (including Endgame signed out and Wishes `SampleWishes`), falling back to drawings when hidden, disabled, or short on room.
  - **Last button:** stay **Done** in every state.

- [x] Questions asked (content, where each guide opens, whether any opens by itself, scope and reuse) and the answers and boxes written here. *(2026-12-27: user answered both pick-list rounds; decisions and outlines recorded above.)*
- [x] Copy for all four page guides drafted and reviewed through Claude Sonnet 5.6 (Medium) with the `humanizer` skill. *(2026-12-27: drafted all four 3-step guides and ran them through Claude Sonnet 5.6 Medium with `humanizer`; also tightened four labels against the real pages: Planner **Edit**, **Year in review** button, unlocked-only / "4★ or lower" in Cleanup, and server-known reset times in Endgame.)*
- [x] **Mockup built, user picks recorded, design critique run (by Claude Sonnet 5.6 Medium) and fixes folded in, and user approves the whole mockup.** *(2026-12-27: `.mockups/page-guides.html`; picks 1A + 2A; Claude Sonnet 5.6 Medium critique, all 12 fixes + A/B/C folded in, 192/192 combinations with 0 overflow and 0 wrapped phone titles; user answered "looks good".)*
- [x] Shared stepped guide shell extracted from `QuickGuide.tsx`, all four page guides and fallback drawings built, and verified on the emulators (light/dark, 375/768/1280 px, reduced motion, signed out / no upload / with data, keyboard/focus, zero console errors). *(2026-12-27, port 3200 emulators, headless Chrome: 72/72 matrix checks across signed-out, no-upload, and with-data × 375/768/1280 px × light/dark × reduced-motion, plus QuickGuide auto-open & step-2 pointing check; Guide never auto-opens, 44×44 phone tap target never wraps on Endgame modes, focus lands on H2 title and returns to Guide button on close, spotlight arrows on enabled desktop targets and fallback drawings when hidden/disabled/tight, 0 console/page errors.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (E2E not run unless asked). *(2026-12-27: added "Page guides" paragraph under "Quick guide" in `docs/ARCHITECTURE.md`; extended `e2e/guide.spec.ts` with signed-out and signed-in Page guides tests. E2E not run.)*
- [x] Fresh reviewer (Claude Sonnet 5.6 Medium) passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-27, Claude Sonnet 5.6 Medium, 1 round: pass, 0 must-fix, 2 minor copy notes, both folded in: Wishes empty-state step 3 starts with "After your first import", and Wishes step 2 fallback drawing says "above the views" so it holds signed out too.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-27, after both minor review fixes and the Crit Value formula tweak: lint clean, type check clean, 553/553 unit tests pass, production build passes.)*
- [x] **User checks the local test build (port 3000, real backend, looking only) against the playtest list and approves the commit.** *(2026-12-27: user checked the test build, asked for `(2 × CRIT Rate) + CRIT DMG = CV` on Artifacts step 2, then confirmed "Everything looks good and go ahead and commit".)*

**Playtest list for step 8 (test build, `localhost:3000`).**

- [x] On **Wishes**, press **Guide** and walk all three steps. Step 2 highlights and points at the History / Banners / Pull savings switcher, and the links to paimon.moe and UIGF open in new tabs.
- [x] On **Planner**, press **Guide** and walk all three steps. Step 1 highlights only **Add a character** and **Add a weapon**, and steps 2–3 show clear drawings and wording.
- [x] On **Artifacts**, press **Guide** and walk all three steps. Step 1 highlights the Equipped / All / Unequipped / Cleanup switcher, and steps 2–3 match the filters and Cleanup rules.
- [x] On **Endgame modes**, press **Guide** and walk all three steps. Step 1 highlights the mode switcher, and the wording feels right.
- [x] Narrow the window to phone width (~375 px) on **Endgame modes** and check light mode too. The 44×44 `?` button stays on the same line as the title, and the guides look clear in both themes.

The user confirmed on 2026-12-27 that "Everything looks good" covered the list.

### Step 9: Privacy, Terms, link previews and search basics

Added 2026-12-27 at the user's request, from a pre-launch checklist compared with the code and the live site. The site has no Privacy or Terms page, no preview image for shared links, no `robots.txt` or sitemap (both 404), and most pages share one short description. It comes after the tutorial so the wording covers everything in 1.8.

- **Privacy Policy (`/privacy`):** what the site stores (email, username, profile picture, uploads, wishes, notes and plans), what's public when a profile is shared, what stays in the browser, the one cookie (`gs_signed_in`, only a hint that this browser was signed in), the hashed IP counts behind the rate limits, that Firebase and Vercel handle the data, that there's no tracking, how to delete an upload or the account, and how to get in touch.
- **Terms (`/terms`):** short. Fair use, no guarantees, players own what they upload, and an unofficial fan project not affiliated with HoYoverse.
- **Share image:** the GS mark, the name and the home page headline ("Which of your characters did you actually build?") in Codex gold and night. No game artwork.
- **No cookie popup:** the only cookie is that hint and nothing tracks visitors. Look at this again if analytics are ever added (not planned).

**Decisions (2026-12-27):**
- **Page layout:** clean single-column reading panel (`PageShell` `panel="padded"`) with gold `.section-title` headings and a "Last updated" date.
- **Create account:** quiet one-line note under the **Create account** button linking to Terms and Privacy Policy (no checkbox).
- **Footer:** one wrapping row with diamond separators (`About ◇ Contact ◇ Credits ◇ Privacy ◇ Terms`).
- **Base URL:** `https://gacha-savior-updated.vercel.app` (with `NEXT_PUBLIC_SITE_URL` override if a custom domain is added later).
- **Mockup pick (2026-12-27, `.mockups/legal-and-share.html`):** **1A** (`Framed Codex`) for the 1200×630 share image (double gold frame with corner diamonds, GS mark, name, and home headline on warm night `#13111a`, no game artwork).
- **Critique (2026-12-27, Claude Sonnet 5.6 Medium):** the user took all 11 fixes (Must-fix 1–5 and Worth-fixing 6–11): true 1200×630 proportional share-image spec (`48px` equal inset, `3px`/`2px` double frame, `24px` corner diamonds, `96px` GS mark with rotated spacing, `40px` brand, `74px` wide two-line headline, subtitle dropped); wrapping footer with `min-h-11 sm:min-h-0` phone tap targets, diamonds attached to links, equal link weights; honest IP wording noting Vercel/Google server logs; Privacy includes wish game UID, account creation date, per-account password reset counter, cookie lifetime (up to a year), and Google Form under Services; 16 px (`text-base leading-relaxed`) body copy in a centered `max-w-[65ch]` column with real `.section-title` headings; Create account agreement note after `OfflineNote`, underlined, `whitespace-nowrap` on `Privacy Policy`, opening in a new tab; Contact and `mailto:` as real links; Terms includes a 13+ minimum age line ("You must be at least 13 years old (or the minimum age where you live) to create an account.").

- [x] **Mockup of both pages, the footer links and the share image built, user picks recorded, design critique run and fixes folded in, and user approves the whole mockup.** *(2026-12-27: `.mockups/legal-and-share.html`; pick 1A Framed Codex; Claude Sonnet 5.6 Medium critique, all 11 fixes + A/B/C/E folded in, 16/16 combinations with 0 overflow; user answered "Okay, Everything does look good. I approve".)*
- [x] Every claim on both pages checked against the code (what's stored, what deleting an account removes, the cookie, the rate limits), and the wording reviewed through Claude Sonnet 5.6 (Medium) with the `humanizer` skill. **User approves the final wording.** It isn't legal advice, and no lawyer has checked it. *(2026-12-27: audited `api/account/delete`, `publicProfileStore`, `DeleteData`, `rateLimit`, `proxy.ts`, `username-login`, and browser storage; humanized by Claude Sonnet 5.6 Medium and folded in all critique accuracy additions; user approved.)*
- [x] `/privacy` and `/terms` built with `PageShell` and a `layout.tsx` title each, linked from the footer, with Create account linking to both. *(2026-12-27: added `src/app/privacy/{page,layout}.tsx` and `src/app/terms/{page,layout}.tsx`, updated `footer.tsx` with wrapping 5-link row and 44 px phone tap targets, and added new-tab agreement note to `create-account/page.tsx`.)*
- [x] Share image and preview tags on the public pages, with the full address set through `metadataBase`. Public profiles keep their own title and description. Checked by reading the built pages' tags and opening the image. *(2026-12-27: rendered `src/app/opengraph-image.png` at 1200×630 in Cinzel 600 + `opengraph-image.alt.txt`; set `metadataBase` via `src/lib/siteUrl.ts`, `openGraph`, and `twitter: { card: "summary_large_image" }` in `layout.tsx`; preserved `openGraph.images` via `ResolvingMetadata` in `u/[username]/layout.tsx`; verified tags on all 11 built static HTML files + `/u/nobody` and inspected the PNG.)*
- [x] `robots.txt` and a sitemap of the public pages, using Next.js's own file conventions. Public profiles, `/offline` and `/dev/design` stay out of search: their `noindex` tag stays, and `robots.txt` doesn't block profiles, since a blocked page's `noindex` can't be read. *(2026-12-27: added `src/app/robots.ts` and `src/app/sitemap.ts`; verified built `robots.txt.body` and `sitemap.xml.body`.)*
- [x] A description for each public page that says what it's for and names Genshin Impact. *(2026-12-27: added 111–142 char descriptions naming Genshin Impact to `/`, `/features`, `/about`, `/contact`, `/privacy`, `/terms`, `/genshin/characters`, `/genshin/endgame`, `/genshin/wishes`, `/genshin/artifacts`, and `/genshin/planner`; verified in built HTML.)*
- [x] Verified on the emulators in light/dark at phone, tablet and desktop widths, with reduced motion and zero console errors. *(2026-12-27, port 3200 emulators, headless Chrome: 18/18 checks across `/privacy`, `/terms`, `/create-account` × 375/768/1280 px × dark/light × reduced-motion, 0 overflow, 44 px phone footer tap targets, 0 console/page errors.)*
- [x] `docs/ARCHITECTURE.md` and E2E specs updated in this step (E2E not run unless asked). *(2026-12-27: updated "Page titles and search basics" in `docs/ARCHITECTURE.md`; extended `e2e/pages.spec.ts` with Privacy, Terms, Create account, `robots.txt` and `sitemap.xml` tests. E2E not run.)*
- [x] Fresh reviewer passes against `docs/REVIEW_RUBRIC.md`. *(2026-12-27, Claude Sonnet 5.6 Medium, 1 round: caught 1 must-fix — root `openGraph` overriding child `og:title`/`og:description` — and 6 minor items: long dash in `opengraph-image.alt.txt`, Privacy missing favorites/owned dates/farming ticks & full upload-delete list & wish-delete wording, `/u/[username]` losing `og:type`/`og:site_name`, and descriptions/sitemap for `/genshin/weapons`, `/genshin/materials`, `/genshin/timeline`; all fixed and re-verified in the new build.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-27, after all review fixes: lint clean, type check clean, 553/553 unit tests pass, production build passes; verified unique per-page `og:title`/`twitter:title`/`og:description` + `og:image` in built HTML.)*
- [x] **User checks the local test build and approves the commit.** *(2026-12-27: user checked `/privacy`, `/terms`, phone footer, `/opengraph-image.png`, `/robots.txt`, `/sitemap.xml`, and `/create-account` on `localhost:3000` and approved the commit.)*

**Playtest list for step 9 (test build, `localhost:3000`).**

- [x] Open `/privacy` (already open in your preview tab) and `/terms` from the footer. Check the reading layout, spacing, and wording in dark and light mode. *(2026-12-27: user checked.)*
- [x] Narrow the window to phone width (~375 px) and check the 5-link footer (`About ◇ Contact ◇ Credits ◇ Privacy ◇ Terms`). Nothing overflows and no diamond is stranded. *(2026-12-27: user checked.)*
- [x] Open `/opengraph-image.png`, `/robots.txt`, and `/sitemap.xml` on `localhost:3000`. The 1200×630 Codex share image looks sharp in Cinzel, and `robots.txt` / `sitemap.xml` list the right routes. *(2026-12-27: user checked.)*
- [x] (Optional, signed-out or private window) Open `/create-account` and check the agreement line under the button — **Terms** and **Privacy Policy** open in a new tab. *(2026-12-27: user checked.)*

### Step 10: Docs, pre-release checks, and release of version 1.8.0

- [x] Test the page speed of the main public pages once, and check every page's links once for broken ones. List what's found, and let the user choose what to fix before the release. *(Checked 2026-12-27 on local production build at `localhost:3000`, server stopped afterward: all 22 public/sample pages + 6 metadata routes returned 200 with 0 console/page/network errors and 0 broken images; LCP 124–1,572 ms, CLS ≤ 0.0531, TBT 0–117 ms except `/genshin/characters/Furina` at 295 ms; 48/48 internal links & `#anchors` passed; 28/30 external links returned 200 and 2 returned expected anti-bot codes — Fandom 403, LinkedIn 999. User chose to ship 1.8.0 as-is.)*
- [x] Bump `package.json` to `1.8.0` and update `CLAUDE.md`, `docs/ARCHITECTURE.md`, `PRODUCT.md`, `README.md` (version 1.8.0 + any new credits), and the About page (`"Version 1.8, Month YYYY: The Onslaught & Guide Update"`). *(Checked 2026-12-28: bumped `package.json` and `package-lock.json` to `1.8.0`, updated `README.md`, `PRODUCT.md`, `docs/ARCHITECTURE.md`, `src/app/about/page.tsx`, and `src/app/privacy/page.tsx` per `run-14`; `CLAUDE.md` checked and already current; no new npm dependencies added in 1.8.0 and Stygian Wiki credit already in README + About.)*
- [x] Run pre-release security audit, contradiction check, and dual-model release check (Claude + Gemini); draft release notes (Prism Launcher layout) through Sonnet + `humanizer`. *(Checked 2026-12-28: security audit `run-14` by Claude Opus 5.6 High over `main..phase-13` found 0 confirmed findings and 0 new `needs_validation` leads, saved in `~/security-audit-skill/gacha-savior-updated/run-14/`; folded in the 1-minute link-preview note on `/privacy` and logged the pre-existing stale-tab chunk-delete edge case under Later. Contradiction check by Gemini Helium Medium cleaned up stale lines in `DESIGN.md`, `ARCHITECTURE.md`, `Tools and plugins.md`, and `How to.md`. Private-data & bundle sweep clean across `origin/main..HEAD` + working tree + `.next`. Blind dual-model ship check in `~/security-audit-skill/gacha-savior-updated/ship-check-1.8.0/`: Gemini Neon High and Claude Opus 5.6 Medium both returned `ship` across Rounds 1 and 2 with 0 blocking findings. Release notes, About 1.8 entry, and Privacy line humanized by Claude Sonnet 5.6 Medium.)*
- [x] Run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` (and `npm run test:e2e` if asked). *(Checked 2026-12-28 after the 1.8.0 bump and final `dialog.tsx` / `privacy/page.tsx` / E2E spec fixes: `npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 553/553 pass, `npm run build` clean (36/36 static pages), `npm run test:e2e` 137/137 pass across the full run (124/137) + rerun of the two fixed spec files `e2e/guide.spec.ts` and `e2e/pages.spec.ts` (53/53).)*
- [ ] **User approves the local test build, release notes, commit, merge into `main`, tag `v1.8.0`, push, Vercel deploy, and GitHub release.**
- [ ] After release, move Phase 13 to `docs/DESIGN_ARCHIVE.md`.

**Playtest list for version 1.8.0 (test build, `localhost:3000`).** I checked `/about`, `/privacy`, and `/genshin/endgame` on your signed-in account (looking only, 0 console errors). Left for you:

- [x] **Read the new Version 1.8 row** on `/about` (already open in the preview pane) and the updated link-preview sentence on `/privacy` — confirm the wording feels right. *(2026-12-28: user checked, "everything looks good".)*
- [x] **Open any guide dialog** (for example, **Guide** on `/genshin/endgame` or **Quick guide** from your account menu) and close it with **✕** — confirm the Close button looks and works the same. *(2026-12-28: user checked, "everything looks good".)*
- [x] **Review the drafted 1.8.0 release notes** in chat — confirm every line looks right (and whether to keep or drop the enemy-icons bullet). *(2026-12-28: user approved.)*

---

## Later

Ideas that came up but aren't scheduled yet:

**Moved into Phase 13 (version 1.8, planned 2026-12-26):**

- **Stygian Onslaught**, **Quick website tutorial for new players**, **Enemy icons without resizing**, **One more limit in the Excel reader**, **Tab diamond over the word**, **A "Logging out…" state**, **The Artifacts "Show" buttons on phones**, **Other small places still using the gray placeholder picture**, **Icons on the feature card links**, and **Local specialties by region on the Materials tab**: all moved to [Phase 13](#phase-13-version-18-the-onslaught--guide-update).

**Planned for version 1.9 (not started yet):**

- **My teams (4-character squads + no-repeat checks)** *(new, liked 2026-12-26; inspired by Genshin Optimizer, HoYoLAB Lineup Simulator)*: distinct from the 5-slot display Showcase; build named 4-character teams (or 2-team Abyss / 3-team Stygian lineups) with warnings when two teams share a character or weapon.
- **Team suggestions on the Endgame tab** *(moved to 1.9 on 2026-12-26; asked 2026-12-17)*: clicking a character in an Abyss half (or Stygian Onslaught) would show team comps built from the player's own ready characters. Phase 11 and `PRODUCT.md` currently leave team suggestions out on purpose, so 1.9 will update that decision. Settle before planning: where teams come from (hand-written per cycle, KQM's quick guides — the user's preferred source for teams — or a rule from roles and reactions), owned-only vs. naming ones to build, no-repeat halves/bosses, phone layout, and the Theater equivalent if any. A mockup first.
- *(If there is room in 1.9, or later)* **Saved gear loadouts ("Swap-back" snapshots)** *(new, liked 2026-12-26; inspired by Genshin Optimizer)*: snapshot a character's current weapon and 5 artifacts (using Keep-mark style matching) so you can see who took which piece after swapping gear for Abyss, Theater, or Stygian.

**New ideas liked by the user for later versions (not scheduled yet, 2026-12-26):**

- *Weekly planning & endgame history:*
  - **Weekly reset checklist** *(inspired by paimon.moe)*: tick off weekly bosses and recurring resets (needs its own saved field separate from daily `farmingTicks`, no resin timers).
  - **Weekly boss & conversion planner (Dream Solvent + Dust of Azoth)** *(inspired by Seelie.me, paimon.moe)*: group needed boss drops by boss, add Dream Solvent and Dust of Azoth conversions to `crafting.ts`, and show which 3 Trounce Domains give the most value for active plans (no resin or day timers). *Note: changes Phase 11's decision to leave Dust of Azoth conversions out of crafting.*
  - **Endgame clear log** *(inspired by HoYoLAB Battle Chronicle)*: hand-entered record of the teams and stars/difficulty you cleared each Abyss, Theater, or Stygian season with, beside Timeline.
  - **Birthdays this month** *(inspired by paimon.moe)*: upcoming character birthdays (owned first) using dates the site already stores.
- *Collection & wishes:*
  - **Artifact set shelf & rare main-stat grid** *(inspired by Genshin Optimizer, Akasha.cv)*: per-set piece counts per slot (can you make a 4-piece?) plus counts/best CV for rare main stats (Elemental goblets, EM pieces, CRIT circlets, ER sands).
  - **4★ pull tracker & C6-overflow summary on Wishes** *(inspired by paimon.moe, Star Rail Station)*: total pulls per 4★, Starglitter earned from post-C6 copies, and which 4★s have gone longest without appearing.
- *Sharing & fun:*
  - **Roster poster image** *(inspired by fan-made roster cards)*: save your whole owned roster as one downloadable image.
  - **Team roulette** *(inspired by fan-made randomizers)*: pick a random 4-character team from your built roster for a fun challenge (labeled as random, not advice).
  - **Public profile extras (Account Codex card)** *(inspired by Enka.Network, Akasha.cv)*: opt-in extras on `/u/{username}` (short bio, Day-One seal, collection %, endgame card). *Note: bends `PRODUCT.md`'s "only their showcase" rule.*

**Saved ideas, not picked by the user yet** (2026-12-26; checked only lightly against the code, so look for overlap before planning; keep until the user says they're included):

- **"What should I work on next?"**: a short list on the overview combining plans, missing gear and today's farming.
- **Farming time estimate**: rough Resin and days per plan. This would change Phase 6's decision that the planner "doesn't estimate resin or days".
- **Best artifact upgrades**: for one character, spare pieces that would score higher than what they wear, and who holds each one. Would build on the per-character score.
- **Compare two characters or builds** side by side.
- **Pull wishlist**: characters the player wants, and whether their savings could reach each one. Builds on Pull savings, where PRODUCT.md currently rules out odds and multi-banner planning.

**New ideas from the 1.8 brainstorm, not picked yet** (from 2026-12-26; left out when that plan was written, restored the same day; keep until the user says they're included):

- **Pre-farm unowned & coming-soon characters/weapons in Planner** *(inspired by Seelie.me, Genshin Center)*: plan a character or weapon you don't own yet (starting at Lv 1, talents 1/1/1), so you can farm before a rerun or new patch.
- **Artifact domain & Strongbox overlap guide** *(inspired by Seelie.me, KeqingMains)*: group favorited or planned characters by the domains their sets drop from and mark Strongbox sets, to show which domain helps the most characters at once.
- **Multi-account / server switcher** *(inspired by Seelie.me, paimon.moe)*: hold a main and an alt (or two servers) under one login. *Note: doubles Firestore storage and reads per user on the free Spark plan, so it needs a hard cap (e.g., 2 slots) and its own release.*
- **Share my roster with a friend (co-op compare)** *(inspired by HoYoLAB profiles)*: an opt-in link showing who you and a friend both own. *Note: bends `PRODUCT.md`'s rule that public profiles show only the showcase, and adds public Firestore reads.*
- **Between-uploads scratchpad ("What-if" tweaks)** *(inspired by Genshin Optimizer, Seelie.me)*: temporary local gear or material overrides until the next upload replaces them. *Note: bends `PRODUCT.md`'s "between uploads the data doesn't change" rule.*
- **Copy a character's build as text** *(inspired by Enka.Network, Discord build bots)*: a short 3-line summary (level, constellation, weapon, set, CV/score) to paste into Discord or Reddit.
- **"Who can use this?" for spare gear** *(inspired by KeqingMains, Seelie.me)*: for an unequipped high-score artifact or spare weapon, list owned characters whose weapon type or substat weights match it.
- **Account health check** *(inspired by Genshin Center)*: one view that flags build gaps across the leveled roster (e.g., a level 80+ character with a low-level weapon, a broken set bonus, or a 4★ artifact still equipped).
- **Personal wish records & streaks** *(inspired by paimon.moe)*: a "Records" section on Wishes with all-time streaks (longest 50/50 win/loss streak, luckiest early 5★, most-pulled 4★) from the imported wish history.
- **Shareable single-character link** *(inspired by Enka.Network)*: `/u/{username}/{character}` under the public profile, to share one character's build instead of the whole showcase.

**Everything else:**

- **Package updates after 1.7**: moved to [version 1.7.2](DESIGN_ARCHIVE.md#version-172-package-updates) (2026-12-25).
- **Firebase 13** (suggested 2026-12-25; its own separate release, number undecided, since the user gave 1.8 to the features above on 2026-12-26): `firebase` 11.10.0 to 13.x, two major versions. It clears the last high `npm audit` findings (`@grpc/grpc-js`). Read both upgrade notes first, then test login, sign-up, password changes, offline use, uploads and saved data on the emulators.
- **More unit tests.** `parseGood`, CV scoring, the stat helpers and Phase 5's wish logic (UIGF and paimon.moe reading, merging, pity, storage chunks) are covered by `npm test`. Other pure helpers could follow (Phase 13 covers the ones 1.8 touches). These are the parts where a silent bug gives users wrong numbers.
- **Per-character artifact scoring**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Honkai: Star Rail and Zenless Zone Zero**, using the `games/{gameId}` structure from Phase 1.
- **Security audit run 8 leads** (2026-12-05, both `needs_validation`, details in `~/security-audit-skill/gacha-savior-updated/run-8/NEEDS-VALIDATION.md`): (1) the 100-a-day reset cap can still be drained by someone with about 20 IPs, and a direct Identity Toolkit reset call with the public key may skip the server while App Check is off (an owner check with a test account; App Check on the `app-check` branch would close it); (2) the per-instance route ceiling still multiplies by instance count: using up Firestore's free daily quota takes about 10 warm instances all day, with username login (no daily per-IP cap) the remaining cost; fixes: a daily per-IP cap for login in the same document, or a Vercel Firewall rule on `/api/auth/*`. Not yet planned.
- **Stale-tab chunk delete edge case** (noted in security audit run 14, 2026-12-28; pre-existing): `deleteUpload` (`GenshinDataContext.tsx`) and `deleteHistory` (`WishDataContext.tsx`) delete up to the chunk count that tab last loaded; if another device saved extra chunks since, leftovers can stay in the user's private area until a full account delete (`recursiveDelete`). Fix when touching those stores: read the current chunk count from Firestore inside each delete.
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

1. **Tracking project progress.** Should these phases become GitHub issues, or stay in this document?
