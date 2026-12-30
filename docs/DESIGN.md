# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-12-29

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
| 13 | Version 1.8 ("The Onslaught & Guide Update"): enemy icons without resizing, Excel reader limit + tests, small UI polish + Features card icons, local specialties by region, Stygian Onslaught on Endgame, quick website tutorial, page guides, Privacy/Terms, share image and search basics | 1.7.2 | **Done** (2026-12-28, released as v1.8.0) |
| 14 | Version 1.9 ("The Squads Update"): Firebase project transfer to main Google account, Firebase 13 upgrade, curated KQM team archetypes + lineup helpers, My teams tab (4-character squads + 2-team Abyss / 3-team Stygian lineups + Page guide), Endgame team suggestions dialog on Abyss & Stygian, picked teams saved as a lineup | 13 | **Done** (2026-12-29, released as v1.9.0) |
| 1.9.1 | [A character outside the guide in team ideas](#version-191-a-character-outside-the-guide-in-team-ideas) | 14 | Built on local `version-1.9.1` (2026-12-29); built and playtested, with new page guides and Back to team ideas (2026-12-29); release next |

---

Finished phases (Phase 0 through Phase 14 and version 1.9.0, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

---

## Version 1.9.1: A character outside the guide in team ideas

**Goal:** Let players swap any flexible slot in team ideas (on both Endgame and My teams) to any owned character—even one the KQM guide doesn't list—while keeping Core slots fixed, preventing duplicates, requiring a picked Traveler element, and clearly marking custom picks.

**Decisions (locked 2026-12-29):**

- **1A — Switch to search:** Pressing **"Choose another character…"** at the bottom of a slot's swap list switches the popover to a search of every owned character, with a **"← Guide options"** link back and the **"Swap \<role\>"** heading kept above it.
- **2A — Flexible slots only:** Only flexible slots can change, including flexible slots with 1 owned guide option (shown with a bare `⇄` and no number) or 0 guide options left (hide `(N owned)` at 0). Core slots stay fixed.
- **3A — Tag and guide note:** An outside character gets a **"Your pick"** tag on the slot cell and `Lv. N · Your pick` (plus `· Under 80` / `· Repeats` when relevant) in the swap list, and the team card shows: *"Not every character here is in the KQM guide for this team."*
- **Saved team name:** Keep the guide's team name (e.g., `"Mavuika Melt"`).
- **Tag scope:** Show **"Your pick"** inside the team ideas dialog only (not on the Endgame picked strip or My teams list).
- **Build-around lock:** In My teams' "Build around" mode, lock the character you built around if they sit in a flexible slot so *"Team ideas for X"* always keeps X.
- **Unavailable tiles & Traveler:** Fade only the portrait of disabled tiles, keep names in `text-muted-foreground`, and show **"On team"** for teammates already on the card (current slot's character is shown as selected). Deduplicate the Traveler with `characterIdentity`; if the Traveler has no picked element, disable the tile with **"No element"** and show *"Pick an element on the Traveler page to choose them here."* under the grid.

### Step 1: Final mockup, copy approval, and plan sign-off

- [x] Run design critique and `humanizer` copy check with Claude Sonnet 5.6 (Medium) on `.mockups/custom-character.html` (2026-12-29; Must-fix, Worth-fixing, copy updates, and 4 open questions reviewed with the owner).
- [x] Fold accepted fixes, owner decisions, and visual ride-alongs (both `Repeats · Under 80` on guide rows, Traveler no-element empty state, and Stygian `Battlefield 1–3` labels) into `.mockups/custom-character.html` (2026-12-29).
- [x] Owner approved all 5 `humanizer`-checked before/after copy lines for `DeleteData.tsx` and `/privacy` (2026-12-29).
- [x] Owner reviewed and approved the final `.mockups/custom-character.html` mockup (2026-12-29; `checkAll` 24/24 passed across Dark/Light × Wide/Phone × all 3 tabs and 4 views).

### Step 2: Core logic and unit tests (`src/lib/genshin/teams.ts`, `teams.test.ts`)

- [x] Update `applyEndgamePickedMembers` to accept and restore any owned character placed in a flexible slot (not only `member.flexOptions`), recalculating `needsLeveling`, `elementMatchCount`, and `fitsSuggestedElements`. *(2026-12-29: through the new `swapFlexMember`; unit test "custom picks")*
- [x] Update `normalizeEndgamePicks` so a Traveler in a flexible slot only requires a picked `travelerElement` (while fixed Traveler slots still require the guide's element spec). *(2026-12-29: same test, with Anemo, Pyro and no element)*
- [x] Add unit tests in `src/lib/genshin/teams.test.ts` covering: restoring an outside character in a flexible slot, rejecting duplicates or unowned keys, keeping Core slots fixed, and accepting/rejecting a custom Traveler pick with and without a picked element. *(2026-12-29: one new test, 14 in the file)*
- [x] Targeted `npm test` passes. *(2026-12-29: 14/14, then the whole suite 570/570)*

### Step 3: Shared picker grid and team ideas UI (`CharacterPicker.tsx`, `TeamSuggestionsDialog.tsx`)

- [x] Extract a reusable character search grid from `CharacterPicker.tsx` (or share its grid component) with search input, Enter-to-pick-first, portrait-only dimming, visible reason captions (`"On team"`, `"No element"`), optional level display, current-slot selected state, and optional footer note. *(2026-12-29: `src/components/CharacterGrid.tsx`; the team editor's picker checked in the browser too)*
- [x] Update `TeamSuggestionsDialog.tsx`: *(2026-12-29: scripted emulator run of every flow below, all passed. The empty box is hidden only when building around the Traveler, as the mockup's note says. Save scroll: saving on the last of 9 cards moved the player about 1,900 px up to the status line, fixed after the playtest)*
  - `resolveCurrentMembers` resolves outside owned characters in flexible slots (preserving level, element, `needsLeveling`, and marking custom picks).
  - `MemberCell` opens for any flexible slot (except the locked "Build around" character in My teams), shows bare `⇄` for 1 guide option, hides `(N owned)` at 0, and switches between guide list (`role="listbox"`) and search view (`role="group"`) with `"Choose another character…"` outside the listbox, `"Swap <role>"` kept above `"← Guide options"` and `"Close"`, 44 px phone touch targets, available-height scroll, and `Escape` closing only the popover.
  - Show `"Your pick"` tag on custom cells, `Lv. N · Your pick` (plus `Under 80` / `Repeats`) in the swap list, `"Not every character here is in the KQM guide for this team."` on the card, and `"Your pick."` in the status announcement.
  - Show both `Repeats` and `Under 80` on guide swap rows too (not one or the other).
  - Keep a swapped card visible when *"Hide teams with repeats"* is on until the filter is toggled again (so swapping in a repeated character doesn't vanish the card and drop focus).
  - Make the *"Open My teams"* status link switch `teams:view` to `"teams"` so saved teams are immediately visible.
  - Hide the misleading *"No matching teams yet"* empty box when `travelerUnpicked` is true in *"Suggest a team"*.
  - Verify custom picks carry through **"Pick for …"**, live `onUpdatePickedMembers` sync, **"Save to My teams"**, **"Edit first"**, **"Save as a lineup"**, and repeat warnings. (Also check whether saving a team scrolls the player away from a lower card.)
- [x] Ride-along polish & safe patch updates: *(2026-12-29: labels and copy read back in the browser; `/privacy` already said December 29, 2026; `npm outdated` lists only the skipped major versions)*
  - Align Stygian slot labels in `TeamCards.tsx` and `TeamDialogs.tsx` to `"Battlefield 1"`, `"Battlefield 2"`, `"Battlefield 3"` (matching Endgame).
  - Apply owner-approved `DeleteData.tsx` and `/privacy` copy updates (and bump `/privacy` "Last updated" date).
  - Apply safe patch-level npm updates (`@radix-ui/react-*`, `@types/node` 25.9.13, `eslint` 10.17.0; skip major jumps).
- [x] Update Playwright E2E specs if any selectors or copy changed (do not run E2E unless asked). *(2026-12-29: `teams.spec.ts` covers a custom pick; not run)*
- [x] Verify locally on emulators (`dev:emu:3200`) in light and dark, desktop/tablet/phone, and reduced motion with zero console errors. *(2026-12-29: 24 states at 1280, 768, 375, 320 and 740×360 px, dark and light, light with reduced motion: no axe violations, overflow, phone targets under 44 px or console errors)*

### Step 4: Review, build checks, and release prep (version 1.9.1)

- [x] Fresh code review against `docs/REVIEW_RUBRIC.md` by **Gemini Neon (Medium)** (cross-model review for Claude's build); fix any valid findings. *(2026-12-29: one round, every line pass or n/a, no bugs found)*
- [x] Run full checks: `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`. *(2026-12-29: all exit 0, 570/570 tests)*
- [x] Update `docs/ARCHITECTURE.md` (and `CLAUDE.md` if needed) to document custom picks in team ideas. *(2026-12-29: new entry after "My teams"; `CLAUDE.md` needed no change)*
- [x] Run the production test build on port 3000, verify it read-only, and give the owner a playtest list before asking to commit. *(2026-12-29: signed-in read-only check passed: teammates disabled, tag, note and status line; list below)*

**Playtest list (test build on http://localhost:3000, your real account):** the owner said all good on 2026-12-29. The Traveler with no element was checked on the emulators only.

- [x] **Endgame:** open team ideas for a character, press a slot with ⇄, then "Choose another character…", and pick someone outside the guide. The slot says "Your pick" and the card says not everyone is in the guide.
- [x] Press "Pick for …", close the dialog and open it again. Your character is still there, and the strip under the floor shows them without a tag.
- [x] Swap again on a picked team. The strip changes with it.
- [x] **Repeats:** pick a team on the other half too, turn on "Hide teams with repeats", and swap in someone from the first team. The card stays and warns about the repeat. Turn the switch off and on, and it hides.
- [x] **My teams, "Suggest a team":** the character you build around can't be swapped, even in a flexible slot.
- [x] "Save team" keeps the guide's name, and "Edit first" opens with your character in it. (These save to your real account; delete the team afterwards.)
- [x] With the Traveler's element not picked, their tile says "No element" with a note under the grid. With one picked, you can choose them.
- [x] **Phone:** the search, "← Guide options" and "Close" are easy to press, and the keyboard doesn't cover what you need.
- [x] A Stygian lineup in My teams says "Battlefield 1", "2" and "3".
- [x] **Profile, "Delete my upload":** read the new text, then press Cancel. Read the two changed lines on Privacy.
- [x] **Your call:** the owner chose to stay on the card after saving. *(2026-12-29: focus goes to the card's "Saved to My teams" text; on the emulators the card moved 0 px at 1280 and 375 px, where it had moved about 1,900 px)*


### Step 5: My teams and Endgame page guides (asked 2026-12-29, after the playtest)

- [x] The owner picked **A, five steps** for both guides from `.mockups/guides-1.9.1.html` (2026-12-29).
- [x] Design critique and `humanizer` copy check by Claude Sonnet 5.6 (Medium), with the findings checked against the code and folded into the mockup *(2026-12-29: 3 must-fixes and the smaller ones; 24 of 24 combinations pass)*.
- [x] The owner approved the final mockup (2026-12-29).
- [x] `PageGuide.tsx`, `PageGuideArt.tsx`, the specs, `PRODUCT.md` and `ARCHITECTURE.md` updated, and checked on the emulators *(2026-12-29: 210 step views across both guides, three visitor states, 1280 to 320 px, dark and light: no overflow, axe violations or console errors; focus moves to each title and back to the button)*.
- [x] Reviewed by Gemini Helium (Medium), and full checks passed *(2026-12-29: no bugs; one missing name in `ARCHITECTURE.md` added; lint, types, 570/570 tests and build pass)*.
- [x] Playtested by the owner (OK to commit given 2026-12-29) on http://localhost:3000:
  - [x] My teams, **Guide**: five steps, and steps 1, 2 and 4 point at New team, Suggest a team and the Teams / Lineups switch when there is room.
  - [x] Endgame, **Guide**: five steps, and step 1 points at the mode switch.
  - [x] Phone: the text is easy to read and the buttons are easy to press.
  - [x] Team ideas: saving on a lower card keeps you on that card.

### Step 6: Back to team ideas from "Edit first" (the owner's idea, 2026-12-29)

**Goal:** leaving "Edit first" returns to the same team ideas, with the "Build around" character, swaps and place in the list kept, instead of closing everything.

- [x] The owner picked **A** (a "Back to team ideas" button in place of Cancel) and **A** (back to team ideas after saving) from `.mockups/edit-first-back.html`, and asked to build it (2026-12-29).
- [x] Built, `teams.spec.ts` and `ARCHITECTURE.md` updated, and checked on the emulators *(2026-12-29: at 1280, 768 and 375 px, going back and saving keep the character, swap and place in the list, to the pixel; focus returns to Edit first; ✕ and Escape close everything; New team keeps Cancel; no axe violations or console errors)*.
- [x] Reviewed by Gemini Neon (Medium), and full checks passed *(2026-12-29: 5 findings; 4 fixed (late save failures and stale results after going back, the screen reader message, focus in Safari), and for the fifth only the unnoticed failure was real, fixed by locking Edit first during a save; 10 of 10 emulator checks pass; Safari itself not tested)*.
- [x] Playtested by the owner (OK to commit given 2026-12-29) on http://localhost:3000:
  - [x] My teams, Suggest a team, Arlecchino, swap someone, scroll down, **Edit first**, then **Back to team ideas**: Arlecchino, the swap and your place are kept.
  - [x] **Edit first**, then **Save team**: back on the ideas with "Saved" at the top of the list.
  - [x] **Edit first**, then ✕: everything closes.
  - [x] **New team** still has Cancel.
- [x] Exact copies can't be saved (the owner's choice, 2026-12-29): the team editor stops a team with the same characters as a saved one, whatever the name or order, and names it. Renaming still works, and copies saved before are left alone. *(`findTeamCopy` with a unit test; checked on the emulators at 1280 and 375 px: copy, variation, other slot, rename, edit into a copy)*
- [x] Playtested by the owner (OK to commit given 2026-12-29): Edit first on a saved team, then Save team, shows the message; changing a character lets it save.

### Step 7: Release version 1.9.1

Built and committed on local `version-1.9.1` (`9d5a9d0`, `6264cbf`, `2d0d9ac`), not merged or pushed. The owner asked for the end-to-end tests here (2026-12-29).

- [x] End-to-end tests for Teams and Endgame (`npx playwright test teams.spec.ts endgame.spec.ts`) pass; any failure is explained or fixed. *(2026-12-29: 13/13 passed in 2.9m, all ports free; `e2e/guide.spec.ts:102` updated from 3 to 5 steps after ship check, and `guide.spec.ts` passed 5/5 on 2026-12-30)*
- [x] Pre-release checks from `docs/RELEASE.md` and `project-habits` `references/releases.md`: security audit `run-16` in diff mode over `main..version-1.9.1`, contradiction check, private-data and `.next` bundle sweep, `npm audit` and `npm outdated`. *(2026-12-29: audit `run-16` 0 findings, gate exit 0; contradiction check clean; commits/diff/`.next` sweep clean; `npm audit --omit=dev` 0, full `npm audit` 8 dev-only: 7 known moderate `firebase-tools` + 1 low `tar`; `npm outdated` major jumps only)*
- [x] Version bumped to 1.9.1 (`package.json`, `package-lock.json`, `README.md`); no new version name and no About timeline step. Full checks run again. `/privacy` "Last updated" matches the release day. *(2026-12-29/30: bumped to 1.9.1, `/privacy` already December 29, 2026; lint, `tsc --noEmit`, 571/571 unit tests, and 37/37 `next build` passed after bump, after ship-check fixes, and again after the `TeamDialogs.tsx` edit-copy tweak)*
- [x] Claude Opus 5.6 and Gemini Neon (High) each check the whole diff blind, then both say "ship". *(2026-12-29: saved in `~/security-audit-skill/gacha-savior-updated/ship-check-1.9.1/`; fixed `e2e/guide.spec.ts:102`, `PRODUCT.md:36-38`, `src/app/genshin/teams/page.tsx:514-521`, and at owner's request `src/components/TeamDialogs.tsx:163`; both returned `SHIP` in Round 2)*
- [x] Release notes written, checked with `humanizer` and approved by the owner. *(2026-12-29/30: drafted and checked with Claude Sonnet 5.6 Medium + `humanizer`, saved in `.mockups/release-notes-1.9.1.md`; approved by owner)*
- [x] The owner tried the final test build and approved the release commit. *(2026-12-30: owner approved playtest and release commit)*
- [ ] Merge and tag `v1.9.1`, push, deploy, live checks and the GitHub release, each with the owner's OK.
- [ ] This section moved to `docs/DESIGN_ARCHIVE.md`; vault `Timeline.md` and `Decisions.md` updated.

**Done when:** Every box in Steps 1–7 is ticked with proof, the owner has playtested and approved the commit, and version 1.9.1 is released and live.

---

## Later

Ideas that came up but aren't scheduled yet:

**Moved into Phase 14 (version 1.9, planned 2026-12-28):**

- **My teams (4-character squads + no-repeat checks)**, **Team suggestions on the Endgame tab**, and **Firebase 13**: all moved to [Phase 14](DESIGN_ARCHIVE.md#phase-14-version-19-the-squads-update) (along with transferring Firebase project ownership to the owner's main Google account).

**Moved into Phase 13 (version 1.8, planned 2026-12-26):**

- **Stygian Onslaught**, **Quick website tutorial for new players**, **Enemy icons without resizing**, **One more limit in the Excel reader**, **Tab diamond over the word**, **A "Logging out…" state**, **The Artifacts "Show" buttons on phones**, **Other small places still using the gray placeholder picture**, **Icons on the feature card links**, and **Local specialties by region on the Materials tab**: all moved to [Phase 13](DESIGN_ARCHIVE.md#phase-13-version-18-the-onslaught--guide-update).

**Saved for 1.10 or later (not picked for 1.9):**

- **Saved gear loadouts ("Swap-back" snapshots)** *(liked 2026-12-26, not picked for 1.9; inspired by Genshin Optimizer)*: snapshot a character's current weapon and 5 artifacts (using Keep-mark style matching) so you can see who took which piece after swapping gear for Abyss, Theater, or Stygian.
- **`modern-web-guidance` codebase scan** *(noted in Obsidian `Tools and plugins.md`, not picked for 1.9)*: run Google Chrome's `modern-web-guidance` plugin after the owner installs it to spot legacy HTML/CSS/browser API patterns.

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
- **Firebase 13**: moved to [Phase 14](DESIGN_ARCHIVE.md#phase-14-version-19-the-squads-update) step 2 (2026-12-28).
- **More unit tests.** `parseGood`, CV scoring, the stat helpers and Phase 5's wish logic (UIGF and paimon.moe reading, merging, pity, storage chunks) are covered by `npm test`. Other pure helpers could follow (Phase 13 covers the ones 1.8 touches). These are the parts where a silent bug gives users wrong numbers.
- **Per-character artifact scoring**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Honkai: Star Rail and Zenless Zone Zero**, using the `games/{gameId}` structure from Phase 1.
- **Security audit run 8 leads** (2026-12-05, both `needs_validation`, details in `~/security-audit-skill/gacha-savior-updated/run-8/NEEDS-VALIDATION.md`): (1) the 100-a-day reset cap can still be drained by someone with about 20 IPs, and a direct Identity Toolkit reset call with the public key may skip the server while App Check is off (an owner check with a test account; App Check on the `app-check` branch would close it); (2) the per-instance route ceiling still multiplies by instance count: using up Firestore's free daily quota takes about 10 warm instances all day, with username login (no daily per-IP cap) the remaining cost; fixes: a daily per-IP cap for login in the same document, or a Vercel Firewall rule on `/api/auth/*`. Not yet planned.
- **An old tab can overwrite newer changes** (Phase 14 ship check, 2026-12-29; the owner chose to fix it later for everything at once): teams, lineups, plans, notes and favorites are each saved as a whole list, so a tab or second device that loaded earlier, including one that uploads, can overwrite what was saved elsewhere since. Fix all of them together in one tested change. In the same change, have a finished upload set `squadWrites.current.saved` (`GenshinDataContext.tsx`) to the lists it stored: if a lineup save waiting since before the upload is refused while a later team save succeeds, the screen now goes back to lists from before the upload.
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
