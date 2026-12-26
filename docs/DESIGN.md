# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-12-26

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
| 1.7.2 | Package updates: Next.js 16.5.3, `firebase-tools` 16, Genshin 7.3 data from `genshin-db`, small fixes, unoptimized small icons | 1.7.1 | In progress |

---

Finished phases (Phase 0 through Phase 12 and version 1.7.1, including patch versions, UI additions and the Games hub) live in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md).

---

## Version 1.7.2: package updates

> **In progress (2026-12-26): steps 1 and 2 committed on branch `version-1.7.2` (not pushed); step 3 committed there too; step 4 committed there too; step 5 committed there too; step 6 (review and release) next.** A patch to the live 1.7.1 that updates packages and clears about half of the `npm audit` list (20 packages to 11). No new features, and no look or wording changes except the data credit in step 3 and, in step 4, a browser tab title, the name shown for a lowercase character address and the Traveler's address and heading. Step 5 (fewer image transformations) was added on 2026-12-26, and the release moved to step 6. A patch gets no version name and no About step.

### What the user decided (2026-12-25)

- **The updates go into 1.7.2**, from the audit results and `npm outdated`.
- **`AGENTS.md` doesn't keep Next.js's "upgrade reminders" block.** It told agents to follow upgrade prompts, but updates here run only when the user says so.
- **Dependabot alerts are on** for this repo (27 open, none critical). Its automatic pull requests stay off.
- **Firebase 13 waits for its own release, such as 1.8.** It jumps two major versions and handles login and saved data. The `@grpc/grpc-js` advisories it fixes concern gRPC servers.
- **Other major updates stay out:** `tailwindcss` 4, `typescript` 7, `lucide-react` 1, `tailwind-merge` 3, `html-to-image` 2 and `@types/node` 26.
- **The Genshin 7.3 data swap (step 3) is in.** It's the largest part.
- **Small fixes that don't change how pages look are in** (step 4): the Year in review tab title, the Wishes page's `package.json` import and, added 2026-12-26, lowercase character addresses and a plain Traveler address and heading.
- **Fewer Vercel image transformations is in** (step 5, added 2026-12-26). The free plan's last 30 days showed 4.1K of 5K used.

### What to expect from `npm audit`

Tried on copies of `package.json` and the lock file on 2026-12-25; nothing was installed or run.

| After | Packages flagged | High |
|---|---|---|
| Today (1.7.1) | 20 | 5 |
| Step 1's update | 19 | 5 |
| and `firebase-tools` 16 | 11 | 4 (all from `firebase` 11) |
| and `firebase` 13 (not in 1.7.2) | 7 | 0 |

### Steps, and what finished means for each

1. **Routine updates**
   - [x] On a `version-1.7.2` branch, with the dev server and emulators stopped, every package except `genshin-db` is updated within its current range (command below), and `next` and `eslint-config-next` are both on 16.5.3 or a later 16.x. `genshin-db` stays on 5.2.15 until step 3, and `firebase-tools` on 15.x until step 2. *(Checked 2026-12-25: ran the Git Bash command on `version-1.7.2` with all ports free — added 7, removed 5, changed 46; `next` 16.5.3, `eslint-config-next` 16.5.3, `genshin-db` 5.2.15, `firebase-tools` 15.40.0, `hono` 4.13.28; `npm audit` dropped from 20 to 19 (14 moderate, 5 high). Exception noted from `npm outdated`: `npm update` kept `eslint` at 10.16.0 (wanted 10.17.0, peer conflict with `eslint-config-next`'s plugins) and `@types/node` at 25.9.12 (wanted 25.9.13).)*
   - [x] `next.config.mjs` sets `experimental: { agentUpgrade: false }`, and after a run of the dev server `AGENTS.md` has no `nextjs-agent-upgrade` block. *(Checked 2026-12-25: set in `next.config.mjs` after reading `agentUpgrade.md`; `npm run dev:emu` logged `⨯ agentUpgrade`; `AGENTS.md` kept `nextjs-agent-rules` and had no `nextjs-agent-upgrade` block and empty `git diff AGENTS.md`.)*
   - [x] Lint, type check, unit tests and build pass. *(Checked 2026-12-25: `npm run lint` 0 errors, `npx tsc --noEmit` 0 errors, `npm test` 530/530 passed, `npm run build` succeeded on Next.js 16.5.3 with 31/31 static pages.)*
   - [x] The menus, dialogs, tabs and selects (the Radix updates) work with mouse and keyboard on the emulators, in light and dark, at phone, tablet and desktop widths and with reduced motion, with no console errors. *(Checked 2026-12-25 on `npm run emulators` + `npm run dev:emu` signed in as `copytest` in T3 preview and Playwright headless Chrome: user menu, Quick Search dialog, Sort select on `/genshin/characters`, and Tabs on `/dev/design` worked with mouse and keyboard in light and dark, at 1280×800, 768×1024 and 375×812, and with `prefers-reduced-motion: reduce`, with 0 console errors.)*
   - [x] A fresh reviewer from the other company's model checks the step against [REVIEW_RUBRIC.md](REVIEW_RUBRIC.md). *(Checked 2026-12-25: Claude Sonnet 5.6 Medium reviewed the diff and re-ran lint, type check and 530 unit tests; all applicable rubric lines passed, 0 bugs in `next.config.mjs`, verdict flagged only the two packages `npm update` left behind — recorded in box 1 above.)*

   The update command, in Git Bash (tried on a copy on 2026-12-25). A plain `npm update` would move `genshin-db` too:

   ```bash
   npm update $(node -p 'const p=require("./package.json");[...Object.keys(p.dependencies),...Object.keys(p.devDependencies),"hono"].filter(n=>n!="genshin-db").join(" ")')
   ```
2. **`firebase-tools` 16** (development only: the emulators and publishing the rules)
   - [x] **The user installs Java 25 or later.** Version 16 dropped older ones for the emulators, and this PC has Java 23. Without it, stay on `firebase-tools` 15 and move this step to Later. *(Checked 2026-12-26: the user installed it; `java -version` says 25.0.5.1 LTS.)*
   - [x] `.emulator-data` is copied somewhere safe first, since the emulators write it back on exit. *(Checked 2026-12-26: copied to `%TEMP%\gacha-emulator-data-backup` before the install, 6 files with matching hashes. After the check, the folder was replaced with the copy, 6 files and 0 differences, and the copy deleted.)*
   - [x] `firebase-tools` 16 is installed, `npm run emulators` starts with the saved test data, and logging in and uploading work on `npm run dev:emu`. *(Checked 2026-12-26: `npm install --save-dev firebase-tools@16` installed 16.0.1, and `genshin-db` stayed on 5.2.15. The 16.0.0 and 16.0.1 release notes have no breaking change that touches this project besides Java 25. `npm run emulators` imported the saved accounts and Firestore data on the new Firestore emulator 1.23.0. On `npm run dev:emu` in headless Chrome, logging in as `copytest` and uploading `public/sample-data/test-account/all-characters.json` saved 126 characters, 352 weapons and 745 artifacts, still there after a reload, with 0 console errors or warnings on the upload and reload. `emulators:export` to a temp folder also worked. The only errors came before this: the page was opened while the emulators were still starting, with a stale sign-in in the test browser.)*
   - [x] `npm audit` matches the table, with no `tar` finding. *(Checked 2026-12-26: `npm audit` shows 11 (7 moderate, 4 high); the 4 high are `firebase`, `@firebase/firestore`, `@firebase/firestore-compat` and `@grpc/grpc-js`; no `tar`, which `npm ls tar` shows on 8.2.1. `RELEASE.md` and the README's Java line are updated. `npm run lint`, `npx tsc --noEmit`, `npm test` 530/530 and `npm run build` pass.)*
   - [x] A fresh reviewer from the other company's model checks the step against [REVIEW_RUBRIC.md](REVIEW_RUBRIC.md). *(Checked 2026-12-26: Gemini Neon Medium, one round. All applicable rubric lines passed and it found no bugs. Its two notes, this section's out-of-date banner and a short file path, are fixed.)*
3. **Genshin 7.3 data from `genshin-db`** (the "Game data" part of [ARCHITECTURE.md](ARCHITECTURE.md) has the full steps)
   - [x] `genshin-db` is on 5.2.18 or later and has every item in the add-on `scripts/data-patches/agd-7.3.json`; then the add-on is deleted. *(Checked 2026-12-26: `npm view genshin-db version` said 5.2.18 and `npm install --save-dev genshin-db@^5.2.18` installed it. A `node -e` script compared every add-on entry with it: 2 characters, talents and constellations, 3 weapons, 2 artifact sets, 11 materials including Kristallfold, 2 recipes and 5 stat blocks, none missing. Every value the site reads matched; only the talent and constellation internal IDs differ, which the site doesn't use. Add-on deleted.)*
   - [x] `npm run data:genshin` runs, and the differences in `src/data/genshin/` are explained: no character, weapon, set or material goes missing. Check them with short queries, not by reading the files whole. *(Checked 2026-12-26: ran it, then compared every key with a copy taken before. Nothing went missing. Characters 126, weapons 257, artifact sets 65, planner materials 517 and wish items 375 hold the same values; only the `source` label and the order changed. New in 5.2.18: 9 materials and dishes (Condensed Crystallum, two Remnant Incense Guides, a Stardust Trail sigil, Winterlight Frostpane and four dishes) and 6 enemies. Five of the six `REGION_OVERRIDES` were removed, with `characters.json` identical afterwards; Zibai's stays.)*
   - [x] The icon and splash scripts are run once only if the new data needs them, and the unit tests pass. *(Checked 2026-12-26: `npm run icons:materials` once saved the 9 new icons; the 47 without one are the same as before. No new weapon, set or character, so no other script ran. Four enemies came off `NOT_IN_GAME_DATA` and `HAND_PICKED`; their icons were already there. Condensed Crystallum went into `NOT_CRAFTABLE` in `crafting.test.ts` (no recipe in the game's table). `npm test` 530/530, `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. On the emulators as `copytest`, after uploading the all-characters sample: Anastasya, Danica and Torrents of Spring showed their names, pictures, talents or passive and materials, and the pages checked with a console trap logged no errors. A fresh Gemini Neon (Medium) review passed every rubric line that applies and found no bugs. `.emulator-data` restored from a backup, 6 files, 0 differences.)*
   - [x] The AnimeGameData2 credit on the About page and in the README matches what the site still uses. **The user approves the wording first.** *(2026-12-26: the site uses nothing from it now. The user approved the wording. Removed its row from the About page; the README now says only the stopgap script reads it, and no longer calls Anastasya and Danica unreleased. `npm run lint`, `npx tsc --noEmit` and `npm run build` pass, and `/about` on the test build lists genshin-db and no AnimeGameData2.)*
4. **Small fixes** (a fourth, the Traveler address, was added on 2026-12-26 during the test build)
   - [x] Year in review's browser tab title reads like the other Genshin pages' titles, with "· Genshin · Gacha Savior", and the Wishes tab's title is unchanged. (The plain title in `src/app/genshin/wishes/layout.tsx` stops the pages under it from inheriting the template; the Weapons layout shows the fix.) *(Checked 2026-12-26 on `npm run dev:emu`: `curl` of `/genshin/wishes/year` gave the title "Year in review · Genshin · Gacha Savior" and `/genshin/wishes` gave "Wishes · Genshin · Gacha Savior"; headless Chrome as `copytest` showed the same after a click and a reload.)*
   - [x] The Wishes page no longer imports all of `package.json`: `src/app/genshin/wishes/page.tsx` needs only the version, the built browser files don't contain the dependency list, and a UIGF download still names the right version. *(Checked 2026-12-26: the version now comes from `SITE_VERSION` in `next.config.mjs`. Before the change, `npm run build` left the dependency list in `.next/static/chunks`; after it, searching `.next/static` for `firebase-tools`, `@axe-core/playwright`, `eslint-config-next` and `devDependencies` found nothing. A download on the emulators had `"export_app_version":"1.7.1"`.)*
   - [x] A character's address works in any capitals: `/genshin/characters/anastasya` shows the same page as `/genshin/characters/Anastasya`, with the right name in the heading and tab title and your own build if you own them. One helper turns the address into the proper spelling for both the page and the title, with a unit test. The address bar isn't rewritten. (Found 2026-12-26 during step 3; older than 7.3.) *(Checked 2026-12-26: `properCharacterKey` in `genshinCharacters.ts`, and `ownedCharacterKey` now ignores capitals. `npm test` 534/534, `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. On the emulators as `copytest`, `anastasya`, `Anastasya` and `ANASTASYA` showed the same heading, tab title and own build; `hutao` matched `HuTao`; `traveler`, `travelerpyro` and `Traveler` opened the owned Traveler; `nobody` still said "You don't have this character in your latest upload." A fresh Gemini Neon (Medium) review, one round, passed every rubric line that applies and found no blocking bugs. `.emulator-data` restored from a backup, 6 files, 0 differences.)*
   - [x] A link to the Traveler goes to `/genshin/characters/Traveler`, with no element. Typed addresses with an element still work, and the page's heading and tab title say just "Traveler" (the user, 2026-12-26). *(Heading and title: 536 unit tests, lint, type check and build pass after the change, same day.) (Checked 2026-12-26: every link is built by `characterHref`, which now does this; `ownedCharacterKey` takes the last Traveler, as the roster does. `npm test` 535/535, `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. Typed element addresses were tried on the emulators above. The user then tried the test build; the heading came after that.)*
5. **Fewer image transformations** (Vercel's free plan includes 5,000; past that, new ones fail and those pictures show their alt text)
   - [x] Material, artifact and weapon icons (about 1,850 small files, 2 to 8 KB on average) are served as they are (`unoptimized`). Character portraits and splash art are still resized. *(Checked 2026-12-26: `RarityIcon` decides by path with `isSmallIcon` (`src/lib/smallIcons.ts`, unit-tested), because portraits come through it too; the Materials tiles and the two icons in Pull savings set `unoptimized` themselves. A search of `src/` found no other place that resized them, and the reviewer's own search agreed.)*
   - [x] On a test build, those icons load from their own file paths, not `/_next/image`, and look the same in light and dark, on phone and computer, with no console errors. They still show offline. *(Checked 2026-12-26 on a production build with the emulator variables, port 3200, as `copytest` in headless Chrome: 12 pages in light and dark at 1280×800 and 375×812 had 0 of these icons through `/_next/image`, 0 broken pictures and 0 console errors, while portraits still went through it. Beside the resized versions they look the same, a touch sharper at normal screen density. A saved build card kept its weapon and artifact icons, see-through. With the network off, after scrolling the pages online, 242 of 242 artifact icons, 55 of 55 weapon icons and 73 of 73 Talent books showed, no placeholders; the only offline console errors were page data and login requests. `.emulator-data` restored from a backup, 0 differences.)*
   - [x] Decide on `images.minimumCacheTTL` (31 days): Vercel's docs say pictures from `public/` are already kept for up to 31 days, so add it only if something shows it helps. Record the choice and why. *(Decided 2026-12-26: not added. Vercel's image docs, read that day, say local images are "Cached for up to 31 days on the Vercel CDN", keyed by the file's content, and that redeploying doesn't clear them. They describe the setting, 4 hours by default, only for images from other sites, and every picture we resize is in `public/`. They don't say outright that it does nothing for local ones, so look again if usage stays high after the release.)*
   - [x] `docs/ARCHITECTURE.md` says which images are resized, and lint, type check, unit tests and build pass. *(Checked 2026-12-26: "Which images are resized" in the Weapon icons point. `npm run lint` and `npx tsc --noEmit` clean, `npm test` 541/541, `npm run build` passes. Two e2e checks that looked for the old icon addresses are updated, not run.)*
   - [x] A fresh reviewer from the other company's model checks the step against [REVIEW_RUBRIC.md](REVIEW_RUBRIC.md). *(Checked 2026-12-26: Gemini Neon Medium, one round. Every rubric line that applies passed and it found no bugs.)*
6. **Review and release** (see [RELEASE.md](RELEASE.md))
   - [x] `docs/ARCHITECTURE.md` and the `npm audit` list in `RELEASE.md` match the new versions. *(Checked 2026-12-26: `docs/ARCHITECTURE.md` matches installed Next.js 16.5.3, Node 24.11.1, `genshin-db` 5.2.18, `jwks-rsa` 3.2.2 override (still needed by `firebase-admin` 14.7.0's `^4.0.1`), `SITE_VERSION`, and `isSmallIcon`. `npm audit` reports 11 vulnerabilities (7 moderate under dev-only `firebase-tools` 16.0.1, 4 high under `firebase` 11.10.0 / `@grpc/grpc-js` 1.9.16, 0 critical), and `npm ls` confirms `tar` 8.2.1, `hono` 4.13.28 and `cross-spawn` 7.1.2 — matching `docs/RELEASE.md`.)*
   - [x] Security audit in diff mode over `main..version-1.7.2`, the findings shown to the user before any fix. *(Checked 2026-12-26: `run-13` outside the repo in `~/security-audit-skill/gacha-savior-updated/run-13/`. Blind read-only passes by Gemini Neon (High) and Claude Opus 5.6 (High): 0 findings, 0 blocking across all 18 changed code and config files plus `package-lock.json` (1,153 entries all on `registry.npmjs.org`, no new install scripts, all 9 added `.webp` icons 64×64 WebP). Gate exited 4 ("incomplete") only because the packet budget left out 516 lines across deleted dev-only `scripts/data-patches/agd-7.3.json` and 4 large minified `src/data/genshin/*.json` files, which both passes scanned directly. Shown to the user before moving on.)*
   - [x] Contradiction check and private-data sweep. *(Checked 2026-12-26: Gemini Helium (Medium) and Claude Sonnet 5.6 (Medium) checked repo docs, `project-habits` and the Obsidian vault. Fixed obvious stale lines in `CLAUDE.md`, `PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, and vault `Home.md` and `Tools and plugins.md`; resolved the 4 conflicts with the user's picks (`AGENTS.md` Next.js block note, `CLAUDE.md` Firestore rules console fallback, HoYoWiki-first portrait order in `ARCHITECTURE.md` and `How to.md`, and vault `How to.md` / `Tools and plugins.md` updates). Private-data sweep over `origin/main..version-1.7.2`: all 7 commits use the GitHub no-reply email; 0 emails, local paths, secrets or debug statements in the diff; added `firebase-export-*` to `.vercelignore` to match the local export folder. `npx skills check`: all project skills up to date.)*
   - [x] `package.json`, the lock file and the README say 1.7.2, and the full checks pass again after the bump. *(Checked 2026-12-26: bumped `package.json`, `package-lock.json` and `README.md` to `1.7.2`. `npm run lint` 0 errors, `npx tsc --noEmit` 0 errors, `npm test` 541/541 passed, `npm run build` passed on Next.js 16.5.3 (31/31 static pages, `⨯ agentUpgrade`), and `.next/static` bundle sweep found 0 private/dev matches and 1 `1.7.2` version match.)*
   - [x] **The user says whether to run the end-to-end tests** (suggested here, since the updates reach every page). *(2026-12-26: the user said to run them, on `4d9170e`. With `--workers=4` to save time, 121 of 128 passed and 7 ran out of time, most likely from the heavier load. Those 7 were rerun with the config's 2 workers and all passed, so every test has passed once. No test or code was changed. Use 2 workers next time. Run them again only if step 6 changes code.)*
   - [x] Ship check: a Claude and a Gemini model each review the release, and both say "ship". *(Checked 2026-12-26, saved in `~/security-audit-skill/gacha-savior-updated/ship-check-1.7.2/`: Claude Opus 5.6 (Medium) and Gemini Neon (High) ran blind Round 1 reviews, both caught an uncommitted local path in the audit box above (fixed to `~/...`), plus `.gitignore` (`firebase-export-*/`) and `.vercelignore` (`.agd-cache`) hygiene fixes. Both agreed Gemini's non-blocking `uploadChanges.ts:124` case-sensitive `isTravelerKey` note is pre-existing and safe to wait. In Round 2, both verified the fixes and independent private-data sweeps, and both returned **"ship"**.)*
   - [x] **The user tries the test build** (playtest list below). *(Checked 2026-12-26: the user tried the production test build at `localhost:3000` with their real account and said all looks good, commit and handoff for the release. Signed-out smoke checks also passed on `/`, `/about`, `/genshin`, `/genshin/wishes`, `/genshin/wishes/year`, `/genshin/characters/anastasya`, `/genshin/characters/Traveler`, and `/TravelerPyro` with CSP and `X-Frame-Options: DENY`.)*
   - [ ] **The user says to commit, merge, tag, push, deploy and publish.** Then the live site is checked.

### Playtest list for the step 5 checkpoint (test build, real account)

- [ ] Log in on `localhost:3000`. Your characters, weapons and wishes are all there.
- [ ] Open Weapons, Artifacts, Materials and Planner. Every icon shows and looks the same as before, maybe slightly sharper.
- [ ] On Wishes, open Pull savings. The small icons beside Primogems and Intertwined Fates show.
- [ ] Press Ctrl+K and search for a weapon, a material and a character. Each shows its picture.
- [ ] On a character with gear, open Build card and save it as an image. The weapon and artifact icons are in the picture, with no black boxes.
- [ ] Optional: open Weapons and scroll down, turn off your Wi-Fi and reload. The icons you saw still show.

*(2026-12-26: Claude walked the pages in the tab the user had logged in to, opening pages and searching only: Overview, Characters, Weapons, Artifacts, Materials, Planner, Wishes with Pull savings, and quick search. No weapon, artifact or material icon was resized, no picture was broken and no errors were logged. The user then said it all looks good and to commit.)*

### Playtest list for the test build

- [ ] Log out and back in. Your characters, weapons and wishes are all there.
- [ ] Upload your latest export. The "Since your last upload" panel makes sense.
- [ ] Open a 7.3 character and a 7.3 weapon. The names, pictures, talents and materials look the same as before.
- [ ] Open a menu, a dialog, a dropdown and quick search on your phone and your computer.
- [ ] Save a build card as a picture.

*(2026-12-26: the user tried the test build on `localhost:3000` with their real account and said all looks good, commit and handoff for the release.)*

### Playtest list for the steps 1-2 checkpoint (test build, real account)

- [x] Log in on `localhost:3000`. Your characters, weapons and wishes are all there.
- [x] Open the account menu, quick search (Ctrl+K) and the Sort dropdown on Characters. Each opens and closes with mouse and keyboard.
- [x] Click through the Genshin tabs. Nothing looks different from the live site.

*(2026-12-26: the user tried the test build and said to commit.)*

### Playtest list for the step 3 checkpoint (test build, real account)

- [ ] Log in on `localhost:3000`. Your characters, weapons and wishes are all there.
- [ ] On Characters, open Anastasya and Danica. Names, pictures and talents show, and materials too if you own them.
- [ ] On Weapons, open Torrents of Spring, Silverdawn or Blazing Lionfang if you have one. Name, picture and passive show.
- [ ] Open the Materials tab. Nothing is missing that you had before.
- [ ] Open About and scroll to Credits. AnimeGameData2 is gone, and the other rows read as before.

*(2026-12-26: Claude walked these pages in the tab the user had logged in to, opening pages only. Names, pictures and text showed, no picture was broken, the console logged no errors, and About no longer lists AnimeGameData2. The user then said to commit.)*

### Playtest list for the step 4 checkpoint (test build, real account)

- [ ] Log in on `localhost:3000`. Your characters, weapons and wishes are all there.
- [ ] Open a character you own. Then change their name in the address bar to all lowercase and press Enter. The same page shows, with your build, the right name in the heading and tab, and the address stays as you typed it.
- [ ] On Characters, click your Traveler. The address ends in `/Traveler`, with no element, and your build shows. Previous and next still work from there.
- [ ] Open `/genshin/characters/nobody`. It says you don't have this character.
- [ ] On Wishes, click Year in review. The browser tab says "Year in review · Genshin · Gacha Savior". Back on Wishes it says "Wishes · Genshin · Gacha Savior".
- [ ] Optional, since it saves a file: on Wishes, click Download. The file opens and says `"export_app_version":"1.7.1"`.

*(2026-12-26: the user tried the test build and said it's all good, then asked for the Traveler heading to say just "Traveler".)*

### Handoff notes (2026-12-26)

- **Done:** step 1 ("Routine updates") on branch `version-1.7.2` (committed in `bef0a95`): updated packages via the Git Bash command (`next` and `eslint-config-next` on `16.5.3`, `genshin-db` stayed on `5.2.15`, `firebase-tools` on `15.40.0`, `hono` on `4.13.28`; `npm audit` 19: 14 moderate, 5 high), set `experimental: { agentUpgrade: false }` in `next.config.mjs`, passed lint/tsc/530 tests/build, verified Radix menus/dialogs/tabs/selects on the emulators (light/dark, phone/tablet/desktop, reduced motion, 0 console errors), and ran a fresh Claude Sonnet 5.6 (Medium) review. All servers stopped and ports verified free.
- **Done:** step 2 (`firebase-tools` 16.0.1, Java 25.0.5.1, `npm audit` 11: 7 moderate, 4 high). `RELEASE.md` and the README's Java line are updated. Saved emulator data was restored from the backup. All servers stopped.
- **Done:** step 3 (`genshin-db` 5.2.18, 7.3 add-on deleted), committed on `version-1.7.2` on 2026-12-26 after the user's test build. Nothing pushed.
- **Done:** step 4 (Year in review tab title, `package.json` import, lowercase character addresses, and the plain Traveler address and heading), committed on `version-1.7.2` on 2026-12-26 at the user's word, not pushed. The user tried the test build. Claude Opus 5.6 and Gemini Neon (both Medium) then reviewed the whole step separately, at the user's request: no blocking bugs. Opus found that a file listing `Traveler` before `TravelerPyro` would open the wrong one; fixed, with a test. A signed-out e2e test was added (it passed in the 2026-12-26 run). A second Opus review said safe to commit. The "Traveler" heading was then seen in headless Chrome on the test build, signed out. If a file lists two Travelers, gear held by plain "Traveler" now goes to the last one.
- **Then (the user, 2026-12-26, "make the 2 agree"), committed the same day, not pushed:** "Fill empty slots" and the "since your last upload" notes now match gear the way the character page does (`buildEquipmentIndex`), so capitals don't matter there either. A file with several Travelers keeps their keys when compared. `npm test` 538/538, lint, type check and build pass. Tried on the emulators with a made-up two-Traveler file: "Fill empty slots" ranked the Traveler who holds the gear first, gear spelled "Hutao" showed under Hu Tao, the same file twice said nothing changed, and there were 0 console errors.
- **Left alone (older than 1.7.2, only if a file is odd):** with two Travelers, `characterNotes.ts` still takes the first; a made-up `travelerxyz` address opens the Traveler.
- **Stopping the emulators:** stopping a background task left the emulator and dev server processes running. Check the ports and end what's still listening.
- **Git:** on branch `version-1.7.2`. Steps 1-5 are committed there on top of `83b3a4b` (2026-12-26). Nothing pushed, merged or deployed.
- **Done:** step 5, committed on `version-1.7.2` on 2026-12-26 on top of `e79219c`, not pushed, after the user's test build (Claude Opus 5.6 Low): weapon, artifact and material icons are no longer resized. Changed: `RarityIcon.tsx`, `PullSavings.tsx`, the Materials page, a comment in `downloadPicture.ts`, `smallIcons.ts` with its test, one `sw.test.ts` case, two e2e selectors and the docs.
- **Decided in the step 5 thread (2026-12-26):** `images.minimumCacheTTL` stays at its default; enemy icons wait under Later; the e2e tests ran before the release and need another run only if step 6 changes code, with the config's 2 workers.
- **Done (step 6 pre-release, 2026-12-26):** version checks against `ARCHITECTURE.md` and `RELEASE.md`, diff-mode security audit `run-13` (Gemini Neon High + Claude Opus 5.6 High: 0 findings, 0 blocking; reports in `~/security-audit-skill/gacha-savior-updated/run-13/`), contradiction check (Gemini Helium Medium + Claude Sonnet 5.6 Medium; stale lines fixed and 4 conflicts resolved by the user), private-data sweep clean, `.gitignore` (`firebase-export-*/`) and `.vercelignore` (`firebase-export-*`, `.agd-cache`) synced, bumped to `1.7.2` (`package.json`, `package-lock.json`, `README.md`), full checks passed (`lint`, `tsc`, 541/541 unit tests, `next build` on 16.5.3, bundle sweep clean), dual-model ship check (`~/security-audit-skill/gacha-savior-updated/ship-check-1.7.2/`, Claude Opus 5.6 Medium + Gemini Neon High: 2 rounds, both **"ship"**), humanized release notes drafted by Claude Sonnet 5.6 Medium, and the user tried the production test build at `localhost:3000` and approved committing and handing off for the release.
- **Decided in the step 6 thread (2026-12-26):** keep the committed `nextjs-agent-rules` block in `AGENTS.md` and leave any new Next.js blocks unstaged; note the Firebase console 403 fallback beside `npx firebase deploy --only firestore:rules` in `CLAUDE.md`; list HoYoWiki first for portraits (with Fandom wiki and Enka.Network as fallbacks); keep pre-existing case-sensitive `isTravelerKey` in `uploadChanges.ts:124` and `characterNotes.ts:68` for later so no app code changes after the passing 128/128 e2e run.
- **Next:** release `1.7.2` in a new thread (after the user's go-ahead): merge `version-1.7.2` into `main`, tag `v1.7.2`, push `main` + tags (including `83b3a4b`), deploy with `npx vercel --prod`, publish GitHub release `v1.7.2` using the humanized notes in `.mockups/handoff-release-1.7.2.md`, check the live site and API routes without burning image transformations, move the finished 1.7.2 section to `docs/DESIGN_ARCHIVE.md`, and update `PRODUCT.md`, `docs/DESIGN.md`, and the Obsidian vault.
- **Enemy icons** (about 20 files) are still resized; the user saved that for later (see Later).
- **Decided in the step 4 thread (2026-12-26):** a Traveler's address is plain `/Traveler` and the heading says "Traveler", while Previous/Next, "Equipped by" and build cards keep the element; "Fill empty slots" and upload notes match gear like the character page; the tab diamond fix waits under Later; for step 4 the user asked for Opus and Neon to review separately, then Opus again before committing.
- **Decided 2026-12-26:** the user approved a release-note layout for all projects (`project-habits` → `references/releases.md`, no "Full Changelog" link); use it at step 6. Published releases stay as they are. The lowercase address fix joined step 4.
- **Old sites:** `gachasavior` and `Gacha-Savior-App` are archived on GitHub and their Vercel projects are deleted. Keep the Firebase project they shared, because the live site uses it.
- **Don't run** `npm audit fix --force`.
- **At the release** (the user's preferences from 1.7.1): show the release notes before publishing them, and for a security fix deploy first, then push, so the live site is fixed before the code is public.

---

## Later

Ideas that came up but aren't scheduled yet:

- **Tab diamond over the word** (the user, 2026-12-26, "maybe a fix for later"): when the Genshin tab bar is narrow enough to scroll sideways, the active tab's diamond overlaps the tab's name (seen on Wishes, desktop, dark).

- **Enemy icons without resizing** (the user, 2026-12-26, "save enemy icons for later"): the 20 or so icons in `public/enemy-icons/` (Endgame tab, `EndgameParts.tsx`) still use Vercel's image transformations. Serve them as they are, as 1.7.2 step 5 did for weapon, artifact and material icons (`src/lib/smallIcons.ts`).
- **One more limit in the Excel reader** (1.7.1's ship check, 2026-12-25, both reviewers agreeing it can wait). Details outside the repo (`~/security-audit-skill/gacha-savior-updated/ship-check-1.7.1/`).
- **Package updates after 1.7**: moved to [version 1.7.2](#version-172-package-updates) (2026-12-25).
- **Firebase 13** (suggested 2026-12-25 for its own release, such as 1.8): `firebase` 11.10.0 to 13.x, two major versions. It clears the last high `npm audit` findings (`@grpc/grpc-js`). Read both upgrade notes first, then test login, sign-up, password changes, offline use, uploads and saved data on the emulators.
- **More unit tests.** `parseGood`, CV scoring, the stat helpers and Phase 5's wish logic (UIGF and paimon.moe reading, merging, pity, storage chunks) are covered by `npm test`. Other pure helpers could follow. These are the parts where a silent bug gives users wrong numbers.
- **Per-character artifact scoring**: moved to [Phase 10](DESIGN_ARCHIVE.md#phase-10-version-15-per-character-score-banners-pull-savings) (2026-12-04).
- **Honkai: Star Rail and Zenless Zone Zero**, using the `games/{gameId}` structure from Phase 1.
- **Team suggestions on the Endgame tab** (asked 2026-12-17, while checking step 5 on the test build). Clicking a character in a floor's half would show team comps that use them for that floor, built from the player's own ready characters. Phase 11 left team suggestions out on purpose ("No team suggestions"), so this changes that decision. When it's scheduled, settle first: where the teams come from (hand-written per cycle like the suggested elements, KQM's quick guides (the user's preferred source for teams), or a rule from roles and reactions), whether it shows only owned characters or also names ones to build, how Floor 11's shared halves avoid using anyone twice, what it shows on phones (a dialog or a panel under the tile), and the Theater's equivalent if any. A mockup first.
- **Local specialties by region on the Materials tab** (asked 2026-12-17, after the 7.3 upload). Today the Local specialties group is one list in the game's bag order, 61 items across eight regions. It could use the same region shelves as talent books and weapon materials (`byRegion` and `REGION_ORDER` in `src/lib/genshin/materialBag.ts`), with a heading per region in the game's order. The region is already in genshin-db's item type ("Local Specialty (Snezhnaya)"), but `materialBag.json` doesn't keep it yet, so `bagGroup` in `scripts/build-game-data.mjs` would need to write it. A small fix: a mockup first, then the usual checks; when it's scheduled, settle whether search and the group counts change.
- **Security audit run 8 leads** (2026-12-05, both `needs_validation`, details in `~/security-audit-skill/gacha-savior-updated/run-8/NEEDS-VALIDATION.md`): (1) the 100-a-day reset cap can still be drained by someone with about 20 IPs, and a direct Identity Toolkit reset call with the public key may skip the server while App Check is off (an owner check with a test account; App Check on the `app-check` branch would close it); (2) the per-instance route ceiling still multiplies by instance count: using up Firestore's free daily quota takes about 10 warm instances all day, with username login (no daily per-IP cap) the remaining cost; fixes: a daily per-IP cap for login in the same document, or a Vercel Firewall rule on `/api/auth/*`. Not yet planned.
- **A "Logging out…" state** (ship check of 1.6, 2026-12-22): logging out usually takes under a second, but up to 7 when a save is stuck or another tab holds the saved data, with nothing on screen meanwhile. A mockup first.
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

1. **Tracking project progress.** Should these phases become GitHub issues, or stay in this document?
