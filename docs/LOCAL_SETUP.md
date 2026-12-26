# Local setup notes

Read the part you need when working on preview servers, Playwright, the ESLint config, or FigCraft. CLAUDE.md points here so these notes don't load into every session.

## Emulators

- **Use the emulators for anything that signs in or writes data.** They run under the demo project `demo-gachasavior`, which can't reach the real project. `dev:emu` uses `cross-env` to override `NEXT_PUBLIC_FIREBASE_PROJECT_ID` and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`, `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST`. In that mode `firebaseAdmin.ts` needs no service account. Emulator data is exported to `.emulator-data/` (gitignored) on exit and imported on the next start. To read emulator data directly, send REST requests with `Authorization: Bearer owner` to `http://127.0.0.1:8080/v1/projects/demo-gachasavior/databases/(default)/documents/...`.

## Preview servers (`.claude/launch.json`)

- `.claude/launch.json` has `dev`, `emulators`, `dev:emu` and `dev:emu:3200` configurations for previewing in the Claude desktop app (`dev:emu:3200` is the emulator build on port 3200 (3100 is the e2e tests' port), for checking while the user is signed in to their real account on the test build at localhost:3000, which `dev:emu` would sign out), plus `start` (`npm run start`, the production build from `npm run build`, for the test build the user checks before every commit and deploy), `start:emu:3200` (that production build served on port 3200 with the emulator variables, for checking production-only behavior such as the Content-Security-Policy while signed in to an emulator account; build it first with the same variables as `dev:emu`, e.g. `npx cross-env NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-gachasavior next build`, and rebuild with `npm run build` before the user's test build) and `mockups`, which serves the gitignored `.mockups/` folder (standalone HTML design mockups) on port 4100 with Python's `http.server`.

- **The service worker** (`public/sw.js`) runs only in production builds, so check offline mode on `start:emu:3200` with the network off in the browser's tools. It stays on that address afterwards; the next `npm run dev` there removes it (the first load may still use it, so reload once).

## Firebase config and npm

- Copy `.env.example` to `.env.local` for the Firebase config. `src/lib/firebase.ts` throws at startup if any value is missing.
- On Windows, stop the dev server before running `npm install`. Files the server holds open can make npm silently skip packages; this once left out `@opentelemetry/api`, which `firebase-admin` needs, and the server crashed when the route loaded.

## ESLint

- `eslint.config.mjs` sets `settings.react.version` explicitly. Without it, `eslint-plugin-react` crashes under ESLint 10 while trying to auto-detect the version. The React Compiler lint rules are on, including `react-hooks/set-state-in-effect`: don't call `setState` synchronously in an effect body. Read external state with `useSyncExternalStore` or a lazy `useState` initializer, and set state from async callbacks.

## Playwright

- The playwright Claude Code plugin writes its snapshots, console logs and screenshots to `.playwright-mcp/` (gitignored). On the user's machine it runs as a local MCP server `playwright-chrome` (`npx @playwright/mcp@latest --browser chrome --headless`, added with `claude mcp add --scope local`), and the plugin's own windowed copy is turned off for this folder in `.claude/settings.local.json`. Playwright's Firefox builds don't start on that PC (Windows reports a missing `mozglue` side-by-side assembly), so stay on Chrome or Edge.

## Plugins turned off here

- `.claude/settings.local.json` turns off the `firebase`, `vercel`, `example-skills` and `plugin-dev` plugins for this folder, to save tokens. Deploy with `npx vercel --prod`, and publish rules with the Firebase CLI or the console.

## Mockups and FigCraft

- **Mockups are shown in the chat, not FigCraft** (the user's calls, 2026-12-17 and 2026-12-21). `AGENTS.md` says how, and when to use the `mockups` launch config instead. The FigCraft setup below stays only for when the user asks for it by name.
- FigCraft (ArtCraft's desktop design app, installed by the user at `C:\Program Files\ArtCraft\FigCraft`) is a local MCP server `figcraft`, added 2026-12-17 with `claude mcp add --scope local`: `figcraft-cli.exe mcp` with read roots `public/` and `.mockups/` and the write root `.mockups/figcraft/`. Keep its roots away from the project root, `.env.local` and the service account key. Design files made with it go in `.mockups/figcraft/` (gitignored). Its calls go to the open FigCraft window only while Preferences › AI agents allows it; otherwise they run headless inside the roots. The window only allows its own agent folder (`Documents\ArtCraft\Agents\FigCraft`, with no setting to change it), so with "Let AI agents use this window" ticked every call is refused: keep it unticked, work headless, save to `.mockups/figcraft/` and open the `.figcraft` file in FigCraft to look. Cinzel isn't installed and font downloads are off (Text › Missing fonts), so mockups use Castellar as a stand-in for Cinzel.

## The old site

- Retired on 2026-12-25: the old Vercel projects (`gachasavior`, `gacha-savior-app`) are deleted and both GitHub repos are archived. Unfinished capstone edits are on the `capstone-unfinished-work` branch of `Randell157/gachasavior`. The Firebase project is shared with the live site, so never delete it. The project began as the user's CS capstone. The new repo has been public since version 1.0 (tag `v1.0.0`, 2026-11-11).
