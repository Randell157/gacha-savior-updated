# CLAUDE.md

Gacha Savior is a website where players track and organize their gacha game accounts. Only Genshin Impact is supported so far; Honkai: Star Rail and Zenless Zone Zero show as "Coming soon". The owner's working rules, shared with other tools, are in AGENTS.md, which loads with this file:

@AGENTS.md

## What the code doesn't show

- **Live site:** https://gacha-savior-updated.vercel.app/, Vercel project `gacha-savior-updated`, deployed from this folder with `npx vercel --prod`. Its environment variables are set in the Vercel dashboard: the `NEXT_PUBLIC_FIREBASE_*` values as Config, `FIREBASE_SERVICE_ACCOUNT_KEY` as Secret. The older `gachasavior` site was retired on 2026-12-25 (see docs/LOCAL_SETUP.md).
- **Firebase is on the free Spark plan**, so no paid services or products.
- **The GitHub repo is public.** Commits use the GitHub no-reply email already set for this repo; keep personal emails and private files out of commits and docs.

## Which doc to read, and when

- **Feature work:** the phase in [docs/DESIGN.md](docs/DESIGN.md), and [PRODUCT.md](PRODUCT.md) for who the site is for. Keep PRODUCT.md current when those facts change.
- **Changing code:** the section for that area in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), not the whole file, because it's very long. `grep -n '^### ' docs/ARCHITECTURE.md` lists the sections.
- **Any UI change:** [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), and "UI conventions" in ARCHITECTURE.md.
- **Finishing a phase step:** [docs/REVIEW_RUBRIC.md](docs/REVIEW_RUBRIC.md) says how the fresh review runs. Small fixes and copy changes skip it.
- **A release, a `SecurityFatalError` from the build, or an `npm audit` report:** [docs/RELEASE.md](docs/RELEASE.md).
- **Preview servers, Playwright, ESLint config or FigCraft:** [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md).
- **Suggesting or installing a skill or plugin:** [docs/SKILL_CANDIDATES.md](docs/SKILL_CANDIDATES.md) lists what the user already looked at. Record what was decided there.

## Commands

```bash
npm run dev          # dev server on port 3000, using the REAL Firebase project
npm run emulators    # local Auth (9099) + Firestore (8080), UI on port 4000
npm run dev:emu      # dev server pointed at the emulators (start them first)
npm run lint
npx tsc --noEmit     # type check
npm test             # unit tests, about a second
npm run build        # production build
npm run test:e2e     # end-to-end tests; stop the dev server and emulators first
npm run migrate:usernames [-- --apply]       # LIVE project; dry run without --apply (:emu for the emulator)
npx firebase deploy --only firestore:rules   # publish firestore.rules (needs `npx firebase login`; if the CLI hits 403, paste into the Firebase console)
```

After a game patch, run `npm run data:genshin` first, then `icons:weapons`, `icons:artifacts`, `icons:materials`, `images:splash`, `data:test-export` and `data:test-wishes`. Run `icons:enemies` after adding an Abyss cycle or Theater season. While genshin-db lags behind a patch, download the AnimeGameData2 files into `.agd-cache/` once by hand (at most one fetch a day), then run `node scripts/build-agd-patch.mjs [--check]` to build the local add-on.

- **Use the emulators for anything that signs in or writes data.** They run under the demo project `demo-gachasavior`, which can't reach the real one.
- **Unit tests:** add cases when a tested module's behavior changes. Import with the `.ts` extension and keep tested code free of `@/` imports, since plain Node can't resolve them.
- **End-to-end tests** run only when the user asks, because a full run costs a lot of tokens. Still update the specs when features or copy change.
- **Don't read the files in `src/data/genshin/` whole.** Two of them would cost over 100,000 tokens. Look up entries with a short `node -e` query or the helpers in `src/lib/genshin/`.
- **Stop the dev server before `npm install`.** On Windows, files it holds open can make npm silently skip packages.

## Rules for every change

- Data pages are `"use client"` and read data only through `useGenshinData()`. Import types from `src/lib/genshin/types.ts`. Never show a raw GOOD key; use the helpers (`formatStatName`, `weaponName`, `artifactSetName`, `materialName`).
- Use the design system's tokens (`bg-card`, `text-gold`, `border-line`, `.frame`, `.ledger`…) rather than raw colors; its parts are on `/dev/design` (development only). Every page uses `PageShell` (or `CenteredPage` / `PageFrame`), and a new route gets a `layout.tsx` with its title.
- Every hard-coded color class has a `dark:` partner (theme tokens need none). Small text is at least `text-muted-foreground`. Controls without visible text get an `aria-label`.
- Copy: sentence case, "Log in" as two words, American spelling, "owned" not "obtained", "…" as one character, and no long dash joining two thoughts (write two sentences). The rest is under "Copy" in ARCHITECTURE.md.
- Use the shadcn components and the `@/*` import alias. Keep full-inventory views paged.
- Don't call `setState` synchronously in an effect body (the React Compiler lint rules catch it). Read external state with `useSyncExternalStore` or a lazy `useState` initializer.

## Keeping docs current, in the same change

- **This file and `docs/ARCHITECTURE.md`:** update them when a change makes them wrong or incomplete (new routes, contexts, `src/lib` modules, data flow, commands). They describe how the code works today, not plans. When a phase is finished, move what it built into ARCHITECTURE.md and mark it done in DESIGN.md. When a phase is released, move its section from `docs/DESIGN.md` to `docs/DESIGN_ARCHIVE.md` so the plan doc stays small.
- **Credits, without being asked:** anything made by someone else (a dependency, data source, images, icons, fonts, a file format) goes in the README's "Credits" under the matching heading, with name, link, author and license read from its own `package.json` or LICENSE. Game artwork, names and text are credited to HoYoverse. If players see or use it on the site, also add it to `CREDITS` in `src/app/about/page.tsx`; code libraries, fonts and development tools stay only in the README. Remove the credit when the thing is removed.
