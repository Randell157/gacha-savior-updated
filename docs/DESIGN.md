# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-12-25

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
| 1.6.1 | Fixes: a second tab showing only part of the account's data, and black backgrounds on some portraits | 11 | **Done** (2026-12-24, released as v1.6.1) |
| 12 | Version 1.7: code cleanup with `/simplify` (and a Ponytail trial), a text pass with the `humanizer` skill, Planner speed, showcase fixes, About and Features pages | 11 | **Done** (2026-12-25, released as v1.7.0) |
| 1.7.1 | Fixes: stricter wish and Excel imports, safer name lookups, the Wishes links | 12 | In progress (planned 2026-12-25) |

---

Finished phases (Phase 0 through Phase 12, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

---

## Version 1.7.1: import checks and small fixes

> **Planned 2026-12-25, on a `version-1.7.1` branch from `main`.** A patch to the live 1.7.0: three fixes to older code suggested in security audit run 11, and three small items from 1.7's ship check. The audit details stay outside the repo (`~/security-audit-skill/gacha-savior-updated/run-11/`), since the repo is public. A patch gets no version name and no About step.

### What the user decided (2026-12-25)

- **The safe name lookup goes in five more places** than the audit's main findings listed: owned dates, the timeline's trimming, upload changes, showcase changes and the spreadsheet download. No size limit on .json files for now.
- **Saved wishes with impossible dates are left out quietly,** as other broken wishes already are, and the next import takes them out of the saved history. Any real date from 2020 to 2099 counts, so a wrong clock on the device can't hide real wishes.
- **Package updates stay out** (`genshin-db` 5.2.18, `next` 16.5.3).
- **Profile's line** becomes "Upload your export first, so there's something to show."

### Steps, and what finished means for each

1. **Import checks**
   - [x] A wish whose date isn't a real one from 2020 to 2099 is skipped on import (UIGF and paimon.moe) and when the saved history loads, and the monthly chart always ends, with a test for each. (`isWishTime` and `monthlyCounts` in `wishes.ts`, two new unit tests; on an emulator production build, 2026-12-25: a file with one such wish imported the other 1,004, and a history saved with one opened normally.)
   - [x] An Excel file over the limits (10 MB, 50 MB unpacked, 100 columns, 50 sheets, 2 million cells and rows, 50 million characters) gets the existing "This Excel file couldn't be read" message, with tests; the test paimon.moe export still imports. (`xlsx.ts`, a new unit test for each limit; on an emulator production build, 2026-12-25: a file over 10 MB got the message, and the paimon.moe file made 1,781 wishes. The user added after the audit: a file with unfinished rows, cells or text is read only once, so it can't freeze the tab; one more test, and the test workbook reads the same as before.)
   - [x] Lookups by a name from a file use the table's own entries only: wish banners, sheets and items, character notes, owned dates, timeline trimming, upload changes, showcase changes and the spreadsheet, with tests. The user added artifact scores and the Materials page after the ship check. (eight new unit tests; the Materials page by reading; on an emulator production build, 2026-12-25: a character page and the roster open with a key the site doesn't know.)
2. **Wishes links**
   - [x] Both Primogems links open Pull savings, in the same tab and in a new one, and a new tab leaves this tab's remembered view alone. (on an emulator production build, 2026-12-25: a normal, Ctrl and middle click on both links; this tab still remembered Banners.)
   - [x] A `?view=` address wins over the remembered view, then leaves the address bar; a reload keeps the player's choice, and Back returns to the overview. Checked offline too, on a production build. (on an emulator production build, 2026-12-25: both links, reload, Back and Forward, then the same offline with the service worker answering.)
   - [x] End-to-end specs cover both links, a reload, Back and offline (run only when the user asks). (In `wishes.spec.ts`. The user asked for the full run on 2026-12-25: 127 of 127 pass. The dev server has no service worker, so opening the page offline was checked on the production build instead.)
3. **Small fixes**
   - [x] Profile's public profile row uses the approved line. (Approved by the user 2026-12-25; checked at 375 px in dark.)
   - [x] `changeField` puts a failed save back only for the same account. (By reading: the undo checks `s?.uid === uid`, like the other saves. There's no practical way to reach it in the browser.)
4. **Review and release**
   - [x] Lint, type check, unit tests and build pass, and the changes are checked on the emulators with no console errors. (2026-12-25: 530 unit tests, lint, types and build pass; 33 browser checks. The only console error is the 404 for a portrait the site doesn't have, which shows the letter tile as before.)
   - [x] `docs/ARCHITECTURE.md` matches the code. (The Wishes view, `asked`, the Excel limits, wish dates, keys from a file, the overview's link.)
   - [x] Security audit in diff mode over `main..version-1.7.1`, the findings shown to the user before any fix. (Run 12, 2026-12-25: nothing introduced, gate exit 0. One older gap in the Excel reader was shown to the user, who chose to fix it here. Report outside the repo.)
   - [x] Contradiction check and private-data sweep. (2026-12-25: Gemini Helium (medium) found three stale lines, fixed. No private data, debug code or new files in the change.)
   - [x] `package.json`, the lock file and the README say 1.7.1, and the full checks pass again after the bump. (2026-12-25: 530 unit tests, lint, types, build and the 33 browser checks.)
   - [x] Ship check: a Claude and a Gemini model each review the release, and both say "ship". (2026-12-25, two rounds: Claude Opus 5.6 (medium) and Gemini Neon (high) both say ship on the final code. Round 1 found gaps in the Excel limits and two more lookups, fixed. One small Excel limit went to Later.)
   - [x] **The user tries the test build** (playtest list below). (2026-12-25: run in the user's logged-in tab at their request; then they said to commit.)
   - [ ] **The user says to commit, merge, tag, push, deploy and publish.** Then the live site is checked.

### Playtest list for the test build

Run 2026-12-25 on the test build by Claude, in the user's own logged-in browser tab at the user's request. The middle click stood in for Ctrl+click. The user's own export said "No new wishes", and the wish count stayed the same.

- [x] On the Genshin overview, click the Primogems link (the number, or "Add them in Pull savings"). Wishes opens on Pull savings, and the address has no `?view=`.
- [x] Pick Banners on Wishes, go back to the overview, and Ctrl+click or middle-click the same link. The new tab shows Pull savings. In the first tab, Wishes still opens on Banners.
- [x] After opening Pull savings from the link, pick History and reload. It stays on History.
- [x] From Pull savings, press Back. You return to the overview.
- [x] Your wish history has the same number of wishes as before, and "Wishes per month" looks the same.
- [x] Import your own paimon.moe Excel file. It says "No new wishes", or adds only new ones, and nothing says the file couldn't be read.
- [x] On the Features page, "Open Wishes", "Open Banners" and "Open Pull savings" each open the right view.
- [x] A character's artifact score, notes and owned date look the same as before. (The user checked Furina, 2026-12-25.)
- [ ] Optional, only on an account with no upload: Profile's public profile row says "Upload your export first, so there's something to show."

---

## Later

Ideas that came up but aren't scheduled yet:

- **One more limit in the Excel reader** (1.7.1's ship check, 2026-12-25, both reviewers agreeing it can wait). Details outside the repo (`~/security-audit-skill/gacha-savior-updated/ship-check-1.7.1/`).
- **Package updates after 1.7** (found 2026-12-25; the user left them out of 1.7 and 1.7.1): `genshin-db` 5.2.18 has Genshin 7.3, so it could replace the 7.3 add-on from AnimeGameData2 (then check its credits on About and in the README); `next` and `eslint-config-next` 16.5.3 have small fixes.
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
- **Other small places still using the gray placeholder picture** (noticed during Phase 12 step 11 critique and code review, 2026-12-24): Edit showcase slots (`ShowcaseSlot.tsx`) and the showcase squares on Your games (`src/app/dashboard/page.tsx`) still show `/placeholder.svg` for a character with no portrait; switch them to `NameLetter` + `useNoPortrait` to match the strip buttons and build cards.
- **Icons on the feature card links** (the user's idea, 2026-12-25, approving Phase 12 step 13): a small icon beside each link on the Features page cards (`FEATURES` in `src/components/GenshinFeatures.tsx`). A mockup first.

Kept for a later release from the 1.2 ideas list (2026-11-15):

- **Pull savings planner**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Imaginarium Theater roster check**: moved to [Phase 11](DESIGN_ARCHIVE.md#phase-11-version-16-crafting-endgame-modes-public-profiles-installable-app) (2026-12-04).
- **Installable app (PWA)**: moved to [Phase 11](DESIGN_ARCHIVE.md#phase-11-version-16-crafting-endgame-modes-public-profiles-installable-app) (2026-12-04).
- **Banner timeline with your pulls on it**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Achievement checklist** (paimon.moe): ticked by hand, since GOOD exports have no achievements. Big; a maybe.
- **Showcase import by UID** (Enka.Network style): would read the public in-game showcase through a server route, which goes against PRODUCT.md's "the site doesn't connect to game accounts". Only if that rule changes.

## Open questions

1. **Tracking project progress.** Should these phases become GitHub issues once the new repo exists, or stay in this document?
