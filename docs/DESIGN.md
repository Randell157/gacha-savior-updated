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
| 13 | Version 1.8 ("The Onslaught & Guide Update"): enemy icons without resizing, Excel reader limit + tests, small UI polish + Features card icons, local specialties by region, Stygian Onslaught on Endgame, quick website tutorial, page guides, Privacy/Terms, share image and search basics | 1.7.2 | **Done** (2026-12-28, released as v1.8.0) |
| 14 | Version 1.9 ("The Squads Update"): Firebase project transfer to main Google account, Firebase 13 upgrade, curated KQM team archetypes + lineup helpers, My teams tab (4-character squads + 2-team Abyss / 3-team Stygian lineups + Page guide), Endgame team suggestions dialog on Abyss & Stygian | 13 | In progress (2026-12-28) |

---

Finished phases (Phase 0 through Phase 13 and version 1.8.0, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

---

## Phase 14: Version 1.9 ("The Squads Update")

Branch: `phase-14` (from `main` at `4179fad`). Planned 2026-12-28.

### Goal

Move the Firebase project cleanly under the owner's main Google account (staying on the free Spark plan), clear the last high `npm audit` alerts by upgrading `firebase` to 13, and add two linked team-building features: a private **My teams** tab for 4-character squads and multi-team endgame lineups, and **Endgame team suggestions** on Spiral Abyss and Stygian Onslaught backed by curated KeqingMains (KQM) archetypes matched against the player's own roster.

### Decisions (2026-12-28)

- **Scope:** Firebase project transfer (IAM ownership, Spark plan) + Firebase 13 upgrade + My teams + Endgame team suggestions. **Saved gear loadouts** ("Swap-back" snapshots) stays under **Later** (not picked for 1.9). The **`modern-web-guidance`** plugin scan stays for later.
- **Firebase transfer (Step 1):** Zero-downtime IAM ownership transfer on the existing Firebase/Google Cloud project (add main Google account as Owner, accept invite, verify access; owner chose to keep the alternate Google account as a backup Owner for now, and updated Essential Contacts to the main email). Stay on the free **Spark** plan (keep the hard zero-bill guarantee while App Check stays held on `app-check`). Verified the restricted web API key already has the retired `gachasavior.vercel.app` referrer removed, and signed the Firebase CLI into the main account to fix the old 403 deploy error.
- **Firebase 13 (Step 2):** Upgrade `firebase` `11.10.0` → `13.5.x` as its own step right after the transfer, before feature work, clearing the 4 high `@grpc/grpc-js` audit findings. Check Auth, Firestore offline IndexedDB persistence + logout wipe, CSP (`firebase-js-sdk-policy`), and emulators thoroughly.
- **Curated KQM team archetypes (Step 3):** Hand-written `src/data/genshin/teams.json` built from KQM quick guides and official KQM infographics (`https://keqingmains.com/...` and `https://kqm-uploads.keqingmains.com/...`), checked by the user in 4 batches plus infographic links (2026-12-28), never presented as game data. Uses named KQM flex candidates per slot (ordered by KQM priority). Community terms like `PHEC` (Pyro, Hydro, Electro, Cryo, also swirl priority order) are fine to keep in the UI with a highlight tooltip explaining them (Step 5). Five infographic-backed characters (`Anastasya`, `Mitya`, `Valeriy`, `Vesna`, `Traveler (Cryo)`) are tracked in `infographicOnly` to re-check when full quick guides come out; `Danica` and `WonderlandManekin` stay in `noGuideYet`. Updates `PRODUCT.md`, which previously left Endgame team suggestions out.
- **My teams (Step 4):** New `"Teams"` tab on the Genshin bar (`/genshin/teams`), separate from the 5-slot display Showcase. Supports named 4-character teams (capped at **20**) and grouped lineups (2-team Abyss or 3-team Stygian, capped at **10**). Stored privately on `users/{uid}/games/genshin` (kept through uploads with Traveler key alignment, cleared by Delete upload); public profiles (`/u/{username}`) stay Showcase-only. Lineup checks flag repeated characters across teams (Traveler counted once regardless of element) plus read-only gear-readiness warnings from the current upload (missing weapon, fewer than 5 artifacts, or below Lv 80; no manual weapon overrides). Includes a three-step `PageGuide` on `/genshin/teams`.
- **Endgame team suggestions (Step 5):** Clicking a character in an Abyss half or Stygian Onslaught boss opens a Codex dialog (full-width sheet on phones) listing matching KQM teams made from **owned characters only**:
  - **Matching & sort:** Show KQM teams containing the clicked character, sorted so teams fitting that half's or boss's suggested elements appear first (with other strong teams for that character below).
  - **Ready vs leveling:** Lv 80+ ready teams rank first, followed by teams containing owned characters under Lv 80 marked `"Needs leveling"` (never suggests unowned characters).
  - **Flex slots:** Fill each flex slot with the player's own highest-level fitting character (Lv 80+ first, owned under Lv 80 marked `"Needs leveling"`); skip the archetype if no owned character fits a required slot.
  - **Traveler slots:** Follow existing Endgame readiness — leave Traveler out when no element is picked yet, with a note to pick their element on Overview or Characters.
  - **Picking & repeats:** Players can pick one suggested team per Abyss half (**per floor**, Half 1 vs Half 2, with merged-half floors via `sameHalves` offering two pick slots: Half 1 and Half 2) or per Stygian boss to warn/filter repeats across the other half/bosses (Traveler counted once). Session picks are keyed by Abyss cycle or Stygian season so stale picks don't carry over.
  - **Saving, Teams menu & Theater:** Include **"Save to My teams"** on any suggested or picked team (respecting the 20-team cap and offline read-only state). Also bring KQM team suggestions into the **My teams** tab (`/genshin/teams`) in Step 5 so players can pick a character and start from a recommended KQM team there too (exact placement and options decided in Step 5's mockup). **Imaginarium Theater** skips team suggestions and keeps cast readiness with a one-line note (exact wording refined during the copy pass).
- **Version name:** `"The Squads Update"` (can be adjusted before release).
- **Handoff models (current phase):** keep using Gemini for Phase 14 handoff threads for now (fresh cross-model code reviews and `humanizer` copy passes still run on Claude).

### Done when

- [x] Firebase project ownership lives under the owner's main Google account on the Spark plan, CLI login works without 403, and the retired `gachasavior.vercel.app` API key referrer is removed. *(2026-12-28: main Google account accepted Owner invite on `gachasavior-f5987` and verified Auth/Firestore/Credentials on Spark; alternate account kept as backup Owner by choice; restricted web API key confirmed free of `gachasavior.vercel.app`; `npx firebase projects:list` and `npx firebase firestore:indexes --project gachasavior-f5987` exited 0 with no 403.)*
- [x] `firebase` is on `13.5.x`, `npm audit --omit=dev` shows 0 high vulnerabilities, and Auth, Firestore offline persistence, logout wipe, and emulators all pass. *(2026-12-28: upgraded to `firebase@13.5.1`; `npm audit --omit=dev` reports 0 vulnerabilities; verified all 8 auth/upload/offline/wipe flows on `dev:emu:3200` and `start:emu:3200`, Claude Opus 5.6 Medium review passed, and owner playtested `localhost:3000` including offline mode.)*
- [x] `src/data/genshin/teams.json` is reviewed by the user and tested alongside pure matching and lineup-check helpers. *(2026-12-28: all 4 thematic batches + 8 official KQM infographics reviewed/provided by owner; 77 archetypes in `teams.json` + pure helpers in `teams.ts` pass 563/563 unit tests and clean Claude Sonnet 5.6 Medium review.)*
- [ ] `/genshin/teams` and Endgame team suggestions pass mockup approval, critique, humanized copy review, emulator matrix checks, fresh cross-model reviews, and the user's test build.
- [ ] Version `1.9.0` is released and live, docs and vault notes match the shipped code, and Phase 14 is archived to `docs/DESIGN_ARCHIVE.md`.

---

### Step 1: Transfer Firebase project ownership to main Google account

- [x] **Owner adds their main Google account as IAM Owner** in Firebase Console → Project settings → Users and permissions, and accepts the Owner invitation on the main account. *(2026-12-28: invited from Firebase Console Users and permissions and accepted on main account; `GachaSavior` / `gachasavior-f5987` appears under main account.)*
- [x] **Owner verifies access under the main account** to Firebase Console (Authentication, Firestore Database, Rules) and Google Cloud Console (Credentials → restricted web API key), and decides whether to remove or keep the alternate Google account. *(2026-12-28: all five Firestore collections, Rules, Authentication, and Google Cloud Credentials load cleanly under the main account; Essential Contacts updated to main email; owner chose to keep the alternate Google account as a backup Owner for now.)*
- [x] **Owner confirms the project remains on the free Spark plan** (no billing account linked) and checks the restricted Firebase web API key so the retired `gachasavior.vercel.app` referrer is absent. *(2026-12-28: Spark — No-cost $0/month confirmed in console; `Browser key (auto created by Firebase)` already had `gachasavior.vercel.app` removed, leaving only `http://localhost:3000/*`, `https://gacha-savior-updated.vercel.app/*`, `https://gachasavior-f5987.firebaseapp.com/*`, and `https://gachasavior-f5987.web.app/*`.)*
- [x] **Owner signs Firebase CLI into the main account** (`npx firebase login --reauth`) and verifies project access (no 403). *(2026-12-28: `npx firebase projects:list` lists `gachasavior-f5987 (current)` and `npx firebase firestore:indexes --project gachasavior-f5987` exited 0 with `{ "indexes": [], "fieldOverrides": [] }` and no 403.)*
- [x] **Owner checks live site login and reads** on `https://gacha-savior-updated.vercel.app/` to confirm zero interruption (`.env.local`, service account key, and Vercel env vars untouched). *(2026-12-28: owner confirmed all saved data loads normally on the live site.)*
- [x] Update stale CLI 403 and retired-referrer notes in `CLAUDE.md`, `docs/ARCHITECTURE.md`, and Obsidian `How to.md`; **owner approves commit on `phase-14`**. *(2026-12-28: updated `CLAUDE.md`, `docs/ARCHITECTURE.md`, and Obsidian `How to.md` / `Decisions.md` / `Timeline.md`; owner approved commit on `phase-14`.)*

### Step 2: Firebase 13 upgrade (`firebase` 11.10 → 13.5.x)

- [x] Stop any running dev server, upgrade `firebase` to `13.5.x`, verify `npm audit --omit=dev` reports **0 high vulnerabilities**, and update `docs/RELEASE.md` (remove the `@grpc/grpc-js` bullet and update the known `npm audit` package counts for dev-only `firebase-tools`). *(2026-12-28: confirmed ports 3000/3100/3200/4000/8080/9099 idle; installed `firebase@^13.5.1` -> `13.5.1`; `npm audit --omit=dev` reported `found 0 vulnerabilities`; full `npm audit` reported 7 dev-only moderate findings under `firebase-tools`; updated `docs/RELEASE.md`.)*
- [x] Audit and update (only if needed) every `firebase/*` import across the app (`src/lib/firebase.ts`, `firestoreStore.ts`, `wishStore.ts`, `publicProfileStore.ts`, `readDoc.ts`, `accountProfile.ts`, `endSession.ts`, `accountErrors.ts`, `AuthContext.tsx`, auth/account pages and components) plus `next.config.mjs` CSP against Firebase JS SDK v12/v13 changes (including offline persistence APIs and any new runtime endpoints). *(2026-12-28: audited all 15 app files importing `firebase/*` plus `src/lib/savedData.ts` and `next.config.mjs` against installed `@firebase/firestore@4.21.0`, `@firebase/auth@1.13.13`, and `@firebase/app@0.16.8`: `firestore/<app>/<project>/main` IDB prefix, `firestore_(mutations|targets)_` WebStorage keys, `persistentLocalCache` / `persistentMultipleTabManager` / `terminate` / `clearIndexedDbPersistence`, Auth/Firestore hosts, and `firebase-js-sdk-policy` Trusted Types (unused without `require-trusted-types-for`) all match with no code or CSP changes needed.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` all pass with 0 errors. *(2026-12-28: `npm run lint` 0 errors, `npx tsc --noEmit` 0 errors, `npm test` 553/553 passed, `npm run build` compiled and generated 36/36 static pages with 0 errors.)*
- [x] Check on local emulators (`dev:emu:3200` and production `start:emu:3200`): email login, username login, create account, password change, upload + saved data, offline read-only mode, and IndexedDB wipe on Log out / Delete account (0 console or CSP errors). *(2026-12-28: verified all 8 flows in headless Chrome on both `dev:emu:3200` and production `start:emu:3200` including active SW + offline full-page reload + `indexedDB.databases()` and `firestore_targets_*` wipe on both Log out and Delete account; 0 CSP violations, 0 page errors, 0 unexpected console errors; cleaned temp test accounts and exported `.emulator-data` before stopping emulators.)*
- [x] Fresh cross-model code review against `docs/REVIEW_RUBRIC.md` passes (risky auth/persistence diff: `Claude Opus 5.6 Low/Medium` if Gemini builds, `Gemini Neon High` if Claude builds). *(2026-12-28: 1 round on Claude Opus 5.6 Medium confirmed 0 Firebase v12/v13 code or CSP regressions, same IDB schema v18 / `firestore/<app>/<project>/main` prefix / `firestore_*` keys, and passing lint/tsc/553 tests. Folded in its doc findings: updated `README.md` Node requirement to `24.12 or later` to match `@firebase/*` engines, removed the standalone `@grpc/grpc-js` bullet in `docs/RELEASE.md`, and rebuilt the non-emulator production build before playtest.)*
- [x] **Owner playtests the production build on `localhost:3000`** (signed in, reading own data, offline check if wanted) and **approves commit on `phase-14`**:
  - [x] **Open `http://localhost:3000` signed in (or log in if signed out):** confirm existing saved login/cache from Firebase 11.10 opens cleanly on Firebase 13.5.1, `/dashboard` and `/genshin` load your real saved data, and DevTools Console has 0 errors and 0 CSP warnings. *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **Browse a couple of data pages** (e.g., `/genshin/characters`, `/genshin/wishes`, `/profile`): confirm saved data, profile info, and public-profile/account rows render normally with 0 console errors. *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **(Optional) Toggle Offline in DevTools → Network and reload `/genshin`:** confirm the offline banner appears, saved data still renders from IndexedDB, write controls lock read-only, and going back online clears the banner cleanly with 0 CSP errors. *(2026-12-28: owner confirmed offline mode works cleanly.)*
  - [x] **(Optional) Check Vercel Node.js setting & local Node version:** confirm Vercel's Project Settings → Node.js Version is `24.x` (local PC is on `24.11.1`, 1 patch below `@firebase/*`'s `>=24.12.0` engine warning). *(2026-12-28: `npx vercel project inspect gacha-savior-updated` confirmed Vercel Node.js Version is `26.x`, above `>=24.12.0`.)*
  - [x] **Approve commit on `phase-14`** once playtest looks good. *(2026-12-28: owner approved commit on `phase-14`.)*

### Step 3: Curated KQM team archetypes and lineup helpers

- [x] Draft `src/data/genshin/teams.json` from KeqingMains quick guides and official KQM infographics (named archetypes, character slots/flex options, element/reaction tags, `keqingmains.com` / `kqm-uploads.keqingmains.com` source URLs, `infographicOnly` list, and `noGuideYet` list for characters without a guide or infographic yet); **owner reviews and approves the file in batches**. *(2026-12-28: drafted 77 curated archetypes from live KQM quick guides and 8 owner-provided KQM infographics; owner approved Batches 1–4 and provided infographics for Anastasya, Mitya, Valeriy, Vesna, and Cryo Traveler, with `infographicOnly` for future guide checks and `noGuideYet: ["Danica", "WonderlandManekin"]`.)*
- [x] Build pure `@/`-free helpers in `src/lib/genshin/teams.ts` covering:
  - Reading/normalizing saved teams (`MAX_TEAMS = 20`, 4 slots each, name validation) and grouped lineups (`MAX_LINEUPS = 10`, 2-team Abyss or 3-team Stygian), plus Traveler key alignment across uploads (`ownedCharacterKey`).
  - Lineup conflict and gear-readiness checks: repeated characters across teams in a lineup (counting Traveler once), missing weapon, fewer than 5 artifacts, or character below Lv 80.
  - Endgame team matching for an Abyss half or Stygian boss: teams containing the clicked character sorted with suggested-element matches first (from resolved members' actual elements); owned characters only; flex slots filled by the player's own highest-level fitting character (Lv 80+ first, owned <80 marked `"Needs leveling"`, archetype skipped if no owned character fits); Traveler omitted when no element is picked; and per-floor Abyss (including merged-half floors via `sameAbyssHalves`) / 3-boss Stygian no-repeat filtering and overlap checks. *(2026-12-28: built `@/`-free `src/lib/genshin/teams.ts` with exact 4-slot overlap-aware solver, reused `sameAbyssHalves` in `src/components/EndgameViews.tsx`.)*
- [x] Add unit tests in `src/lib/genshin/teams.test.ts` and data-integrity tests in `src/data/genshin/teams.test.ts` (every roster key valid, every source URL strictly `https://keqingmains.com/...` or `https://kqm-uploads.keqingmains.com/...`, no duplicate archetype IDs, flex-slot selection, unpicked Traveler handling, repeat & gear-warning edge cases). *(2026-12-28: added both test files; 563/563 total tests pass under `npm test`.)*
- [x] Update KQM team-guide credits in `README.md` and `CREDITS` in `src/app/about/page.tsx`, and document `teams.json` / `teams.ts` in `docs/ARCHITECTURE.md` in the same change. *(2026-12-28: updated `README.md` line 50, `src/app/about/page.tsx` `CREDITS`, and `docs/ARCHITECTURE.md`; new public wording checked clean by Claude Sonnet 5.6 Medium with `humanizer`.)*
- [x] `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-28: `npm run lint` 0 errors, `npx tsc --noEmit` 0 errors, `npm test` 563/563 passed, `npm run build` 36/36 static pages with 0 errors.)*
- [x] Fresh cross-model code review against `docs/REVIEW_RUBRIC.md` passes. *(2026-12-28: Claude Sonnet 5.6 Medium round 1 flagged overlap-aware flex selection, resolved-member element fit, and minor edge cases; folded in all fixes and passed clean on fresh round 2 re-check.)*
- [x] **Owner approves commit on `phase-14`**. *(2026-12-28: owner approved commit on `phase-14`.)*

### Step 4: My teams tab (`/genshin/teams`)

- [x] Build mockup (`.mockups/my-teams.html` / `html_preview` + `html_render`, dark mode default, tabbed for Teams view, Lineups view, and phone 375 px layout) with numbered choices (recommended first); **owner picks options** (recorded here). *(2026-12-28: built `.mockups/my-teams.html`, verified 246 combinations across 1280/728/375 px with 0 overflow and 0 broken images, rendered inline; owner picked **1A** 2-column grid of Codex cards, **2A** Codex dialog for create/edit, **3A** segmented Teams/Lineups switch, and **4A** top summary strip + portrait mark for repeat and gear warnings.)*
- [x] Run design critique on the mockup via Claude Sonnet 5.6 (Medium), fold in accepted fixes, run new public copy through Claude Sonnet 5.6 (Medium) with `humanizer`, and get **owner's explicit approval of the whole mockup** before building (stop any mockup server). *(2026-12-28: Claude Sonnet 5.6 Medium critiqued `.mockups/my-teams.html` and humanized all Step 4 copy; owner answered all open questions — partial 1–3 character teams allowed, always-expanded phone lineups, creation order, skip Duplicate in 1.9, keep `Lv.` on all portraits, heading + 1-sentence signed-out empty box — accepted all P0–P3 fixes + humanized copy, verified 156 combinations with 0 overflow/0 broken images in v2, and explicitly approved the whole mockup; no mockup server running.)*
- [x] Add `"Teams"` to `GAMES` in `src/lib/games.ts`, add its entry to `PAGE_LINES` in `src/components/QuickGuide.tsx`, check that the 10-link Genshin top bar fits cleanly across breakpoints, add `/genshin/teams` to `src/app/sitemap.ts` (and Features cards if included), and build `/genshin/teams/layout.tsx` and `/genshin/teams/page.tsx` (`RequireAuth`, signed-out state, empty-upload state, and full Teams / Lineups UI). *(2026-12-28: added `"Teams"` to `GAMES`, `QuickGuide.tsx` `PAGE_LINES`, and `src/app/sitemap.ts`; built `src/app/genshin/teams/layout.tsx`, `src/app/genshin/teams/page.tsx`, `src/components/TeamCards.tsx`, and `src/components/TeamDialogs.tsx`; verified 10-link desktop bar fits with 0 scroll at 1280 px, scrolls smoothly at 768 px, and opens in ☰ at 375 px.)*
- [x] Wire private Firestore persistence on `users/{uid}/games/genshin` as a `PrivateChange` saved via `savePrivate` (never `ShownChange`): update `firestoreStore.ts` (`PrivateChange`, `KeptThroughUploads`, `saveGenshin`'s named field list) and `GenshinDataContext.tsx` (`save()`'s kept object + setters; `useGenshinData.ts` and `firestore.rules` need no change since the owner-only wildcard covers `users/{uid}/games/genshin`). Save up to 20 named 4-character teams and 10 grouped lineups (2-team Abyss / 3-team Stygian), keep across uploads with Traveler key alignment, clear with `deleteUpload`, keep public profiles Showcase-only, and disable edits cleanly in offline read-only mode. *(2026-12-28: wired `teams` and `lineups` in `firestoreStore.ts` and `GenshinDataContext.tsx` via `savePrivate` + atomic `setTeamsAndLineups` when deleting a team used in lineups, `alignTravelerTeams` on re-upload, public profiles untouched, `useOfflineLock` + `OfflineNote` verified offline on emulators.)*
- [x] Update `src/app/privacy/page.tsx` (list saved teams and lineups under stored data and what Delete upload removes) and `src/components/DeleteData.tsx` ("Delete your upload?" dialog copy) so every saved-data notice matches. *(2026-12-28: updated `src/app/privacy/page.tsx` stored data, public-profile private list, and Delete upload bullet, plus `src/components/DeleteData.tsx` upload delete dialog; verified both live on emulators.)*
- [x] Display lineup conflict warnings (repeated characters, Traveler counted once) and read-only gear-readiness warnings (missing weapon, fewer than 5 artifacts, or below Lv 80). *(2026-12-28: `TeamCards.tsx` + `checkLineup` strict `isReady`, `repeatCounts`, dual `2×` top-right / `!` bottom-right portrait badges, deduplicated `To fix:` strip, and `sr-only` explanations verified on emulators and unit tests.)*
- [x] Add a three-step `PageGuide` on `/genshin/teams` (humanized copy, spotlight arrow + fallback drawings, matching Wishes/Planner/Artifacts/Endgame). *(2026-12-28: added `"teams"` to `PageGuide.tsx` and 3 SVG drawings in `PageGuideArt.tsx` targeting `teams-new` and `teams-views`; verified signed-out and signed-in on emulators.)*
- [x] Check on local emulators (`dev:emu:3200` + `start:emu:3200`): light/dark, 375/768/1280 px, reduced motion, offline read-only, signed-out / empty / full states, axe-core clean, 0 console errors. *(2026-12-28: verified all states across `dev:emu:3200` and production `start:emu:3200` including active SW offline reload, light/dark, 375/768/1280 px, reduced motion, full CRUD + reload persistence + delete lineup-clear + focus return, 0 overflow, 0 axe violations, 0 console/page errors; cleaned temp accounts and stopped emulators.)*
- [x] Update unit tests, add `/genshin/teams` to `e2e/a11y.spec.ts`, add `e2e/teams.spec.ts` (do not run E2E until asked), and update `docs/ARCHITECTURE.md` and `CLAUDE.md` in the same change; `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass. *(2026-12-28: expanded `src/lib/genshin/teams.test.ts`, added `/genshin/teams` to `e2e/a11y.spec.ts`, added `e2e/teams.spec.ts` (not run), updated `docs/ARCHITECTURE.md` (`CLAUDE.md` checked, still current); `npm run lint` 0 errors, `npx tsc --noEmit` 0 errors, `npm test` 563/563 passed, non-emulator `npm run build` compiled and generated 37/37 static pages.)*
- [x] Fresh cross-model code review against `docs/REVIEW_RUBRIC.md` passes. *(2026-12-28: 1 round on Claude Sonnet 5.6 Medium passed all code/UI/copy/a11y/public-profile checks and flagged 12 items — accidental Step 5 box tick, Stygian→Abyss→Stygian duplicate slot edge case, dialog focus restoration on Cancel/Escape/save, stale delete error & title blink during delete, blocking editor close mid-save, mounted `role="status"` live region, disabled New lineup reason, `PRODUCT.md`, `e2e/global-setup.ts`, and extra `e2e/teams.spec.ts` cases — all 12 fixed and re-verified with clean `npm run lint`, `npx tsc --noEmit`, `npm test` 563/563, and non-emulator `npm run build` 37/37 static pages.)*
- [x] **Owner playtests `/genshin/teams` on the `localhost:3000` test build** (playtest checklist provided) and **approves commit on `phase-14`**:
  - [x] **Top bar & navigation:** Open `http://localhost:3000/genshin/teams` and check the 10-link Genshin top bar at desktop, tablet, and phone widths (fits cleanly without clipping; `Teams` highlighted with the gold diamond; phone `☰` menu lists `Teams`). *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **Create, edit, and clear slots on a team:** Press **New team**, create a 4-character team and a 2- or 3-character partial team, try **Clear slot**, verify already-picked characters are grayed out (and Traveler counts once), and confirm card layout and gear warnings (`To fix:` + `!` badge) match your latest upload. *(2026-12-28: owner confirmed playtest looks good and requested KQM team suggestions inside `/genshin/teams` as well as `/genshin/endgame` in Step 5.)*
  - [x] **Lineups, repeats, and Stygian → Abyss switch:** Switch to **Lineups**, create a 2-team **Spiral Abyss** lineup and a 3-team **Stygian Onslaught** lineup with a shared character (and optionally a character with a gear warning), check strict `✓ Ready` vs `Repeated characters:` / `2×` + `!` badges / `Incomplete:`, and test switching a Stygian lineup to Abyss to see the Boss 3 drop notice. *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **Persistence & deleting a team in use:** Reload `/genshin/teams` to confirm teams and lineups persist in Firestore, then delete a team that's in a lineup (confirm the dialog names the affected lineup and leaves an empty slot there), and delete any test teams/lineups you don't want to keep. *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **Guide, Privacy, Profile & Public profile:** Open `? Guide` on `/genshin/teams` (check all 3 steps), spot-check `/privacy` and `/profile` → **Delete upload** dialog for the new teams/lineups wording, and confirm your public profile (if enabled) stays Showcase-only with 0 console errors. *(2026-12-28: owner confirmed playtest looks good.)*
  - [x] **Approve commit on `phase-14`** once playtest looks good. *(2026-12-28: owner approved commit on `phase-14`.)*

### Step 5: Endgame & My teams KQM suggestions (`/genshin/endgame`, `/genshin/teams`)

- [ ] Build mockup (`.mockups/endgame-suggestions.html` / `html_preview` + `html_render`, dark mode default, tabbed for Endgame desktop Codex dialog + phone full-width sheet, ready vs `"Needs leveling"` cards, pick-for-half/boss toggle including merged-half Abyss floors, overlap warnings/filter across halves/bosses, `"Save to My teams"` action, Theater note, and the KQM team-suggestion flow inside `/genshin/teams`); **owner picks options** (recorded here).
- [ ] Run design critique on the mockup via Claude Sonnet 5.6 (Medium), fold in accepted fixes, run new public copy through Claude Sonnet 5.6 (Medium) with `humanizer`, and get **owner's explicit approval of the whole mockup** before building (stop any mockup server).
- [ ] Wire clicking a character in Spiral Abyss halves and Stygian Onslaught bosses (`src/components/EndgameViews.tsx`) to open the suggestions dialog with matching owned KQM teams (element-fit teams sorted first, Lv 80+ before `"Needs leveling"`, flex slots filled by highest-level owned fit, unpicked Traveler note, KQM source links checked to `keqingmains.com`, clearly labeled as hand-written picks).
- [ ] Add KQM team suggestions inside `/genshin/teams` (pick a character to view recommended owned KQM teams and prefill or save a team, sharing the same matching logic, KQM links, and offline/20-team-cap guards).
- [ ] Add per-floor Abyss (Half 1 vs Half 2, including two pick slots on merged `sameHalves` floors) and per-boss Stygian team picking via `useRememberedState` keyed by Abyss cycle or Stygian season, with overlap warnings/filtering across the other half/bosses (Traveler counted once) and a **"Save to My teams"** button (respecting the 20-team cap, duplicates, and offline read-only mode).
- [ ] Add the one-line Imaginarium Theater note explaining why Theater stays on cast readiness (exact wording refined during the copy pass), and update Endgame / Teams `PageGuide` copy (humanized) if needed.
- [ ] Check on local emulators (`dev:emu:3200` + `start:emu:3200`): light/dark, 375/768/1280 px, reduced motion, offline read-only, signed-out / empty / full states, axe-core clean, 0 console errors.
- [ ] Update unit tests, `e2e/endgame.spec.ts` and `e2e/teams.spec.ts` (do not run E2E until asked), and `docs/ARCHITECTURE.md` in the same change; `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass.
- [ ] Fresh cross-model code review against `docs/REVIEW_RUBRIC.md` passes.
- [ ] **Owner playtests `/genshin/endgame` and `/genshin/teams` on the `localhost:3000` test build** (playtest checklist provided) and **approves commit on `phase-14`**.

### Step 6: Docs, pre-release checks, and release of version 1.9.0

- [ ] Verify `docs/ARCHITECTURE.md`, `CLAUDE.md`, `PRODUCT.md`, `src/app/privacy/page.tsx`, `README.md` (version `1.9.0` + KQM credit), Features page, and About page (`"Version 1.9, ..."` timeline entry — all new user-facing copy humanized by Claude Sonnet 5.6 Medium) match the shipped code.
- [ ] Run pre-release sweeps per `docs/RELEASE.md` and `project-habits` (`references/releases.md`): page-speed & broken-link check on production build, read-only update checks (`npx skills check`, plugins, `npm outdated`, `npm audit`), scoped security audit (`run-15`), contradiction check (`Gemini Helium Medium`), and private-data + `.next` bundle sweep.
- [ ] Bump version to `1.9.0` (`package.json`, `package-lock.json`, `README.md`) and re-run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` (and `npm run test:e2e` if **owner asks**).
- [ ] Complete blind dual-model ship check (`Claude Opus 5.6 Low/Medium` + `Gemini Neon High`) until both say `"ship"` (max 2 rounds; unresolved disagreements go to owner).
- [ ] Draft Prism-style release notes for `v1.9.0` (humanized by Claude Sonnet 5.6 Medium) and get **owner approval**.
- [ ] **Owner approves the final `localhost:3000` test build** and gives separate explicit OKs for: commit on `phase-14`, fast-forward merge into `main` + tag `v1.9.0`, push to GitHub, deploy (`npx vercel --prod`), live read-only + signed-in checks, GitHub release publication, and archiving Phase 14 into `docs/DESIGN_ARCHIVE.md`.

---

## Later

Ideas that came up but aren't scheduled yet:

**Moved into Phase 14 (version 1.9, planned 2026-12-28):**

- **My teams (4-character squads + no-repeat checks)**, **Team suggestions on the Endgame tab**, and **Firebase 13**: all moved to [Phase 14](#phase-14-version-19-the-squads-update) (along with transferring Firebase project ownership to the owner's main Google account).

**Moved into Phase 13 (version 1.8, planned 2026-12-26):**

- **Stygian Onslaught**, **Quick website tutorial for new players**, **Enemy icons without resizing**, **One more limit in the Excel reader**, **Tab diamond over the word**, **A "Logging out…" state**, **The Artifacts "Show" buttons on phones**, **Other small places still using the gray placeholder picture**, **Icons on the feature card links**, and **Local specialties by region on the Materials tab**: all moved to [Phase 13](DESIGN_ARCHIVE.md#phase-13-version-18-the-onslaught--guide-update).

**Saved for 1.10 or later (not picked for 1.9):**

- **Saved gear loadouts ("Swap-back" snapshots)** *(liked 2026-12-26, not picked for 1.9; inspired by Genshin Optimizer)*: snapshot a character's current weapon and 5 artifacts (using Keep-mark style matching) so you can see who took which piece after swapping gear for Abyss, Theater, or Stygian.
- **`DeleteData.tsx` upload-delete dialog copy** *(optional follow-up noted after 1.8.0 release, 2026-12-28; not picked yet)*: small wording pass on the upload-delete confirmation dialog.
- **Soften `/privacy` wording for third-party chat-app preview caches** *(optional follow-up noted after 1.8.0 release, 2026-12-28; not picked yet)*: clarify that chat apps like Discord or X can cache a link preview longer than Gacha Savior's own 1-minute server cache.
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
- **Firebase 13**: moved to [Phase 14](#phase-14-version-19-the-squads-update) step 2 (2026-12-28).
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
