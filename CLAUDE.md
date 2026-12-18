# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Gacha Savior is a personal project: a website where players track and organize their gacha game accounts. Genshin Impact is the only supported game so far. Honkai: Star Rail and Zenless Zone Zero are planned and appear as "Coming soon" in the game picker. The site is deployed on Vercel at https://gacha-savior-updated.vercel.app/ (Vercel project `gacha-savior-updated`, deployed from this folder with `npx vercel --prod`; the folder's `.vercel/` link is gitignored). Its environment variables are set in the Vercel dashboard: the `NEXT_PUBLIC_FIREBASE_*` values as Config, `FIREBASE_SERVICE_ACCOUNT_KEY` as Secret. The old site at https://gachasavior.vercel.app/ is a separate Vercel project still running the pre-Phase 0 code, linked to the old GitHub repo.

It began as the user's CS capstone and is now continued as a personal project with Claude Code.

Stack: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 3, shadcn/ui (Radix + lucide-react icons), and Firebase (Auth + Firestore). The Firebase project is on the Spark (free) plan.

Planned work is in [docs/DESIGN.md](docs/DESIGN.md), organized into phases with a "Done when" check for each. Read the relevant phase before starting feature work. Who the site is for and what it's trying to be are in [PRODUCT.md](PRODUCT.md), written with the Impeccable design plugin (`/impeccable init`); keep it current when those facts change.

**Before writing a new phase or step into `docs/DESIGN.md`**, ask the user questions until nothing in it is a guess: the player's problem, what's in and out of scope, which pages and data it touches, and "Done when" boxes that can each be checked by running, opening or reading something. Ask 2–4 questions at a time, with a recommended option. Small fixes skip this.

**Before reporting a phase step as finished**, have a fresh subagent review it against [docs/REVIEW_RUBRIC.md](docs/REVIEW_RUBRIC.md), and fix what it finds, up to 3 rounds. That file explains how the review runs. Small fixes and copy changes skip it.

The code is on GitHub (public) at https://github.com/Randell157/gacha-savior-updated, branch `main`, since version 1.0 (tag `v1.0.0`, 2026-11-11). Push only as part of a release, when the user says (2026-12-17): between releases commits stay local on the phase branch, so GitHub only ever shows released work. Commits use the GitHub no-reply email (`git config user.email` is set for this repo); keep personal emails out of commits and files.

## Keeping these docs current

Update this file (commands, rules) and `docs/ARCHITECTURE.md` (how the code works) in the same change whenever a change makes them wrong or incomplete: new routes, contexts or `src/lib` modules; changes to the data flow or Firestore model; new or fixed commands; new conventions. When a design phase is finished, move what it built from "planned" into `docs/ARCHITECTURE.md`, and mark the phase done in `docs/DESIGN.md`. Keep both describing how the code works today, not plans.

**Credits go in `README.md`, in the same change, without being asked.** Whenever a change brings in something made by someone else, add it to the README's "Credits" section under the matching heading (Game content, Account exports, or Libraries and tools): a new npm dependency the site or its scripts use, a data source, images or icons, fonts, or a file format or tool. Give the name, a link, the author where relevant, and the license, read from the package's own `package.json` or LICENSE rather than from memory. Game artwork, names and text are credited to HoYoverse. When players see or use the thing's data, images or files on the site (game content and images, data sources, scanners and file formats), the credit also goes in the About page's Credits section (`CREDITS` in `src/app/about/page.tsx`, at `/about#credits`) in the same change; code libraries, fonts and development tools stay only in the README, which the section links to. Also remove the credit when the thing is removed.

**Before a release, read [docs/RELEASE.md](docs/RELEASE.md)**: the About timeline step and README version line every release gets, the security audit, and the known `npm audit` reports. Read it too when `npm run build` fails with `SecurityFatalError` or `npm audit` reports something.

**Before suggesting or installing a Claude Code skill or plugin, read [docs/SKILL_CANDIDATES.md](docs/SKILL_CANDIDATES.md)**: the ones the user has already looked at, how each fits this project, and the checks to run first. Record what was decided there.

## Commands

```bash
npm run dev          # dev server at http://localhost:3000, using the real Firebase project
npm run emulators    # local Auth (9099) + Firestore (8080) emulators, UI at http://localhost:4000
npm run dev:emu      # dev server pointed at the emulators (start `npm run emulators` first)
npm run build        # production build
npm run lint         # eslint . (flat config in eslint.config.mjs)
npx tsc --noEmit     # type check
npm test             # unit tests (src/**/*.test.ts, Node's built-in runner, about a second)
npm run test:e2e     # end-to-end tests on fresh emulators (stop the dev server and emulators first)
npm run data:genshin # regenerate src/data/genshin/*.json from genshin-db (after a game patch)
node scripts/build-agd-patch.mjs [--check] # a patch's new items from AnimeGameData2 while genshin-db lags (files in .agd-cache/, fetched at most once a day)
npm run icons:weapons # download icons for weapons that don't have one yet (after data:genshin)
npm run icons:artifacts # same for artifact pieces (each set's icon per slot)
npm run icons:materials # same for the planner's materials and the Materials tab's items (after data:genshin)
npm run icons:enemies # same for the enemies in the Abyss and Theater files (after adding a cycle or season)
npm run images:splash # download splash art from HoYoWiki for characters that don't have it (after data:genshin)
npm run data:test-export # regenerate the made-up test export (after data:genshin or a new character)
npm run data:test-wishes # regenerate the made-up UIGF and paimon.moe wish exports (after data:genshin)
npm run migrate:usernames [-- --apply]       # one-time username lowercase migration (live project; dry run by default)
npm run migrate:usernames:emu [-- --apply]   # same, against the emulator
npx firebase deploy --only firestore:rules   # publish firestore.rules (needs `npx firebase login`)
```

- **Use the emulators for anything that signs in or writes data.** They run under the demo project `demo-gachasavior`, which can't reach the real project. `dev:emu` uses `cross-env` to override `NEXT_PUBLIC_FIREBASE_PROJECT_ID` and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`, `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST`. In that mode `firebaseAdmin.ts` needs no service account. Emulator data is exported to `.emulator-data/` (gitignored) on exit and imported on the next start. To read emulator data directly, send REST requests with `Authorization: Bearer owner` to `http://127.0.0.1:8080/v1/projects/demo-gachasavior/databases/(default)/documents/...`.
- `.claude/launch.json` has `dev`, `emulators`, `dev:emu` and `dev:emu:3200` configurations for previewing in the Claude desktop app (`dev:emu:3200` is the emulator build on port 3200 (3100 is the e2e tests' port), for checking while the user is signed in to their real account on the test build at localhost:3000, which `dev:emu` would sign out), plus `start` (`npm run start`, the production build from `npm run build`, for the test build the user checks before every commit and deploy), `start:emu:3200` (that production build served on port 3200 with the emulator variables, for checking production-only behavior such as the Content-Security-Policy while signed in to an emulator account; build it first with the same variables as `dev:emu`, e.g. `npx cross-env NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-gachasavior next build`, and rebuild with `npm run build` before the user's test build) and `mockups`, which serves the gitignored `.mockups/` folder (standalone HTML design mockups) on port 4100 with Python's `http.server`.
- `eslint.config.mjs` sets `settings.react.version` explicitly. Without it, `eslint-plugin-react` crashes under ESLint 10 while trying to auto-detect the version. The React Compiler lint rules are on, including `react-hooks/set-state-in-effect`: don't call `setState` synchronously in an effect body. Read external state with `useSyncExternalStore` or a lazy `useState` initializer, and set state from async callbacks.
- The playwright Claude Code plugin writes its snapshots, console logs and screenshots to `.playwright-mcp/` (gitignored). On the user's machine it runs as a local MCP server `playwright-chrome` (`npx @playwright/mcp@latest --browser chrome --headless`, added with `claude mcp add --scope local`), and the plugin's own windowed copy is turned off for this folder in `.claude/settings.local.json`. Playwright's Firefox builds don't start on that PC (Windows reports a missing `mozglue` side-by-side assembly), so stay on Chrome or Edge.
- **Mockups go in the browser pane, not FigCraft** (the user's call, 2026-12-17): standalone HTML in `.mockups/` served by the `mockups` launch config, since the pane is built into Claude Code. The FigCraft setup below stays only for when the user asks for it by name.
- FigCraft (ArtCraft's desktop design app, installed by the user at `C:\Program Files\ArtCraft\FigCraft`) is a local MCP server `figcraft`, added 2026-12-17 with `claude mcp add --scope local`: `figcraft-cli.exe mcp` with read roots `public/` and `.mockups/` and the write root `.mockups/figcraft/`. Keep its roots away from the project root, `.env.local` and the service account key. Design files made with it go in `.mockups/figcraft/` (gitignored). Its calls go to the open FigCraft window only while Preferences › AI agents allows it; otherwise they run headless inside the roots. The window only allows its own agent folder (`Documents\ArtCraft\Agents\FigCraft`, with no setting to change it), so with "Let AI agents use this window" ticked every call is refused: keep it unticked, work headless, save to `.mockups/figcraft/` and open the `.figcraft` file in FigCraft to look. Cinzel isn't installed and font downloads are off (Text › Missing fonts), so mockups use Castellar as a stand-in for Cinzel.
- **Unit tests** (`*.test.ts` beside the code): they're cheap, so run `npm test` after changing a tested module, and add cases when its behavior changes. Import with the `.ts` extension and keep tested code free of `@/` imports, since plain Node can't resolve them. Details are in the "Unit tests" section of `docs/ARCHITECTURE.md`.
- **End-to-end tests** (Playwright, in `e2e/`): `npm run test:e2e` starts its own empty emulators and dev server on port 3100, so stop any dev server and the emulators first. **Run the tests only when the user asks** (a full run costs a lot of tokens); still update the specs when features change, and when copy changes on purpose, update the text the tests expect. How the setup, helpers and specs work is in the "End-to-end tests" section of `docs/ARCHITECTURE.md`.
- Don't read the generated files in `src/data/genshin/` whole: `characterExtras.json` (~480 KB) and `weaponDetails.json` (~210 KB) would cost over 100,000 tokens. Look up only the entries needed with a short `node -e` query, or use the helpers in `src/lib/genshin/`.
- `.claude/settings.local.json` turns off the `firebase`, `vercel`, `example-skills` and `plugin-dev` plugins for this folder, to save tokens. Deploy with `npx vercel --prod`, and publish rules with the Firebase CLI or the console.
- Copy `.env.example` to `.env.local` for the Firebase config. `src/lib/firebase.ts` throws at startup if any value is missing.
- On Windows, stop the dev server before running `npm install`. Files the server holds open can make npm silently skip packages; this once left out `@opentelemetry/api`, which `firebase-admin` needs, and the server crashed when the route loaded.

## Architecture

The details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). **Before changing code, read the section for that area**, not the whole file (`grep -n '^### ' docs/ARCHITECTURE.md` lists them):

- **Data flow:** uploads, parsing (with the Character Archive's owned dates and the dates-only file), Firestore storage (with the timeline's points), `useGenshinData`, remembered filters.
- **Protected pages:** `RequireAuth`, signed-out views, skeletons, the quick view.
- **Auth and Firestore:** collections, security rules, login, passwords, account routes, the Admin SDK, profile pictures, public profiles (the one collection anyone can read, and what may go in it).
- **Games:** the hub, each game's section and tabs (Materials, Planner, Wishes and Timeline among them), the material planner's pages, today's farming list and switching plans off, the endgame data (Abyss cycles and Theater seasons, `endgame.ts` and `endgameData.ts`) and how to add a cycle or season, the Endgame tab and its enemy icons, adding a game.
- **Character names and portraits:** the roster and its coming-soon characters, collection progress, game data and how to update it after a patch, stat and name helpers, and the Genshin pages (features and sample, the showcase and build card, what changed since the last upload, weapons and each weapon's page with spare copies, artifacts and Crit Value with Cleanup and Keep marks, character page with splash art, notes, tags and the favorites star), the planner's cost and EXP data, shared components, icons.
- **UI conventions:** read before any UI change: the design system's tokens and `/dev/design`, page shells, titles, accessibility, motion, header and its quick search (Ctrl+K), copy, dark mode.
- **Wish history:** reading UIGF and paimon.moe exports, merging, pity and the 50/50 record, Primogems, the UIGF download, storage, the year in review, the hand-written banner list, the Banners view and Pull savings with its Inventory Kamera counts file (`src/lib/genshin/wishes.ts`, `wishStore.ts`, `yearInReview.ts`, `bannerHistory.ts`, `pullSavings.ts`, `currencyFile.ts`, `src/lib/xlsx.ts`, `src/data/genshin/banners.json`).
- **Unit tests:** the Node test runner, `npm test`, and what's covered.
- **End-to-end tests:** the Playwright setup, helpers, specs, and checking the parser by hand.

Rules for every change:

- Data pages are `"use client"` and read data only through `useGenshinData()`. Import types from `src/lib/genshin/types.ts`. Never show a raw GOOD key; use the helpers (`formatStatName`, `weaponName`, `artifactSetName`, `materialName`).
- The site uses the Codex design system in [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) (since version 1.3); read it before any UI change and use its tokens (`bg-card`, `text-gold`, `border-line`, `.frame`, `.ledger`…) rather than raw colors. Its parts are on `/dev/design` (development only). Other redesigns need the user's approval. Every page uses `PageShell` (or `CenteredPage` / `PageFrame`), and a new route gets a `layout.tsx` with its title.
- Every hard-coded colour class has a `dark:` partner (theme tokens change on their own and need none). Small text is at least `text-muted-foreground`. Controls without visible text get an `aria-label`.
- Copy: sentence case, "Log in" as two words, American spelling, "owned" not "obtained".
- Use the shadcn components and the `@/*` import alias. Keep full-inventory views paged.
