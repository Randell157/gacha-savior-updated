# Gacha Savior: Roadmap and Design

Status: draft · Last updated: 2026-11-28

This document describes what comes next for Gacha Savior and how each piece will be built. For how the app works today, see [CLAUDE.md](../CLAUDE.md).

## Goals

1. **Data follows the account.** An upload made on one device shows up on every device the user logs in from.
2. **Genshin goes deeper.** The app moves from showing totals to answering real questions: which artifacts are good, what a character is wearing and how strong their kit is, and how close the user is to pity.
3. **A codebase that can grow.** One shared data layer and working lint, so new features and new games don't keep copying the same code.
4. **Keep the current look** until version 1.3. New pages and features use the same visual style the site has today, or one very close to it (see [UI style](#ui-style)). Version 1.3 ([Phase 8](#phase-8-version-13-redesign)) is the one planned redesign, approved by the user on 2026-11-27; once it ships, the new design system replaces the UI style section.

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
| 9 | Version 1.4: daily-reset countdown, spreadsheet export, materials tab, collection progress, account timeline, build card shapes, wide-screen sides | 8 | Planned (2026-11-28), in progress on `phase-9` |

---

## Phase 0: Groundwork

> **Done (2026-11-01).** Every step below is built; [CLAUDE.md](../CLAUDE.md) describes how the code works now. Where the build differed from the plan:
> - **The shared data hook was built early.** Five ESLint errors came from pages reading localStorage inside `useEffect`. Rather than fixing each page, they now all use `useGenshinData()` (`src/hooks/useGenshinData.ts`), which is still backed by localStorage. Phase 1 only has to replace what's inside that hook.
> - **`eslint-plugin-react` crashes under ESLint 10** unless `settings.react.version` is set, so the config pins it to `"19"`.
> - **Usernames are still case-sensitive.** Lowercasing them now would lock out existing users whose usernames contain capitals, and some do. Phase 1 handles it with a migration (see "Case-insensitive usernames").
> - **Sign-up also rejects usernames containing `/` or `@`.** A `/` isn't allowed in a Firestore document ID, and a name with `@` could never log in, because login treats it as an email.
> - The sign-up transaction blocks username takeover through the app. Since 2026-11-01 the security rules block it outside the app too (see Phase 1, Security rules).

### 0.1 Fix lint

`npm run lint` runs `next lint`, which Next 16 removed. ESLint 10 also stopped reading `.eslintrc.json`.

- Replace `.eslintrc.json` with `eslint.config.mjs` using `eslint-config-next`'s flat config export. Keep today's rules: `react/no-unescaped-entities` off, `@next/next/no-page-custom-font` off, `no-explicit-any` off, and unused variables allowed with a `_` prefix.
- Change the script to `"lint": "eslint ."`.
- Fix whatever the first run reports.

**Done when** `npm run lint` exits cleanly.

### 0.2 Shared types and GOOD parsing

Right now the `GenshinData`, `Character`, `Weapon` and `Artifact` types are written out again in six files, and each copy is slightly different. Validation is a loose "has at least one array" check.

Create `src/lib/genshin/`:

- `types.ts`: one set of types matching the GOOD format, including the fields we ignore today: `ascension`, `talent { auto, skill, burst }`, `mainStatKey`, `substats[]`, `lock`, and artifact `totalRolls`.
- `parseGood.ts`: `parseGood(json): { data, warnings } | { error }`. It checks `format === "GOOD"`, accepts version 2 and 3, drops broken entries with a warning instead of rejecting the whole file, and normalizes empty `location` strings to `undefined`.
- `equipment.ts`: `buildEquipmentIndex(data)`, which maps each character key to their weapon and artifacts. This replaces the separate copies in `Genshin.tsx` and `characters/[key]/page.tsx`.

The two sample files show why lenient parsing matters. They come from different exporters (`Inventory_Kamera` with GOOD v2, and `Irminsul` with GOOD v3) and have different fields, such as `id`, `initialValue` and `astralMark`. The upload message should mention both exporters, not only Inventory Kamera.

**Done when** no page declares its own GOOD types, and both sample files parse with no errors.

### 0.3 Firebase config from environment variables

`src/lib/firebase.ts` hardcodes the config, and the `NEXT_PUBLIC_FIREBASE_*` values in `.env.local` are never read.

- Read the six values from `process.env.NEXT_PUBLIC_FIREBASE_*` and throw a clear error if one is missing.
- Add a `.env.example` with the variable names and no values.
- Set the same variables in the Vercel project before the next deploy, or the live site will break.

Firebase web config values are not secrets; they always end up in the browser. This change is about keeping config out of the code. Real protection comes from the security rules in Phase 1.

### 0.4 Sign-up can take over an existing username

`create-account/page.tsx` writes `usernames/{username}` without checking whether it already exists, so a new account can overwrite someone else's username and take over username-based login. Fix this together with the Phase 1 rules:

- Write the username with a transaction that fails if the document exists, and show "Username is taken."
- Back this up with a security rule that allows creating a `usernames` document but never updating it.

---

## Phase 1: Firestore storage

> **Built (2026-11-01) and tested against the Firebase emulators.** [CLAUDE.md](../CLAUDE.md) describes how the code works now. Where the build differed from the plan:
> - **Emulators first.** `firebase.json`, `firestore.rules`, and `npm run emulators` / `npm run dev:emu` were added so every sign-in and write could be tested locally under the demo project `demo-gachasavior`.
> - **`RequireAuth` waits for the user's data too**, not just auth, so pages inside it never handle a loading state. `/characters` stays public.
> - **The showcase is stored in the main document** (`showcase` field), not as a separate document.
> - **`AuthContext` now listens to the profile with `onSnapshot`.** Reading it once showed "Hello, User!" right after sign-up, because the profile is written just after the account is created.
> - **The lowercase-only rule came after the migration.** The `usernames` create rule now also requires `username == username.lower()`. Once published, it refuses sign-ups for names with capitals on the old deployed site, which writes names as typed; the new code always claims the lowercase name.
>
> **Tested on the emulator:**
> - All 19 rule checks pass: cross-user reads and writes, username takeover, extra fields, signed-out access.
> - Sign-up stores a lowercase claim and keeps the display name. A different capitalization is rejected, and no orphaned login is left behind.
> - Logging in as "TESTUSER" works.
> - A 1,717-artifact upload saves as the main document plus 5 chunks. A smaller re-upload deletes the extra chunks and keeps the showcase.
> - Reloading restores everything from Firestore, and the showcase syncs.
> - Signed-out visits to protected pages redirect to login.
> - Old localStorage data moves over and its keys are removed.
> - The migration script renames, removes duplicates and reports conflicts, and is safe to run again.
>
> **Live rollout (in order):**
> 1. ~~Deploy `firestore.rules`~~ **Done 2026-11-01**: pasted into the console. The CLI was logged in to a different Google account with no access to the project, so `firebase deploy` fails with 403 until the CLI logs in as the project owner. Verified: signed-out reads return 403 on every path, and a real login (zach) moved its localStorage upload into `users/{uid}/games/genshin`.
> 2. ~~Deploy the site~~ **Done 2026-11-02** as a new Vercel project, `gacha-savior-updated` (https://gacha-savior-updated.vercel.app/), deployed with the CLI from this folder. Checked signed out: every page returns 200, `/dashboard` redirects to `/login` with no console errors, and the username route answers an unknown name with 401 (so the Admin SDK key works). The old project at gachasavior.vercel.app was left running.
> 3. ~~Migrate usernames~~ **Done 2026-11-01**, run before the site deploy: 8 checked, "Justin" and "Lapid" renamed. One conflict, "Randell" vs "randell" (two test accounts), was left as is: "randell" keeps the name, and the `Randell` account can still log in with its email. The stale `usernames/Randell` document was deleted in the console on 2026-11-02.
> 4. ~~Remove the fallback and add the lowercase rule~~ **Done in code 2026-11-01**, tested on the emulator (capitalized claim 403, lowercase 200; any capitalization resolves; a leftover capitalized document no longer does). The updated `firestore.rules` was published in the console on 2026-11-02.

### Data model

The 2026 sample export is about 760 KB of JSON once whitespace is removed, and artifacts make up 690 KB of that (1,717 pieces). A Firestore document can hold at most 1 MiB, so one document per upload is already close to the limit and will go over as users collect more artifacts. Artifacts are therefore split into chunks.

```
users/{uid}                              existing: { username, email, createdAt }
users/{uid}/games/genshin                { source, format, version, uploadedAt,
                                           counts: { characters, weapons, artifacts },
                                           artifactChunkCount,
                                           characters: Character[],
                                           weapons: Weapon[],
                                           materials: Record<string, number> }
users/{uid}/games/genshin/artifactChunks/{0..n}   { items: Artifact[] }   (at most 400 per chunk)
users/{uid}/games/genshin/wishes/meta     { gameUid, lastImportedAt, totals, chunks }   (Phase 5)
users/{uid}/games/genshin/wishes/{pool}_{n}   { items: Pull[] }   (at most 2,000 per chunk)
```

- `games/{gameId}` keeps the model ready for `hsr` and `zzz` later.
- Characters (about 90), weapons (about 340) and materials (about 1,350 entries) add up to under 100 KB, so they fit comfortably in the main document.
- 400 artifacts per chunk is roughly 160 KB, well under the limit, with room for longer substat lists.

### Upload flow

1. Parse with `parseGood` (Phase 0.2).
2. In a single `writeBatch`: overwrite the main document, write the new chunks, and delete any old chunks numbered at or above the new count. A batch is all-or-nothing, so readers never see half of an upload. An upload is about 6 to 10 writes, far below the 500-write batch limit and the free tier's daily write allowance.
3. Show a "Last uploaded …" time on the dashboard using `uploadedAt`.

### One shared data hook

Pages already read through `useGenshinData()` (built in Phase 0, currently backed by localStorage). Move it behind a `GenshinDataProvider` in `src/contexts/` and back it with Firestore, keeping its return shape so pages don't change:

- It loads the main document and its chunks once per login and shares the result with every page. This also fixes the same `JSON.parse` work being repeated on every page.
- It keeps today's `{ data, loadError, loading, save }` and adds `lastUploadedAt`. `save` becomes async because it writes to Firestore.
- It reads the data once per session rather than listening for live changes. Data only changes when the user uploads, so live listeners would cost reads for nothing.
- Pages stop redirecting to `/login` themselves. A single `RequireAuth` wrapper does it.

### Moving existing localStorage data

When a user logs in, if `localStorage["genshinData_<uid>"]` exists and there's no Firestore document, upload it automatically, show a short "Your saved data was moved to your account" notice, and then delete the localStorage key. The showcase keeps working; its five slots also move into the main document as `showcase: string[]` so they sync too.

### Security rules

**Rules published as of 2026-11-01** (project on the Spark plan):

```
match /users/{userId} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}
match /usernames/{username} {
  allow read: if true;
  allow write: if request.auth != null;
}
```

Problems with these:
- **Any signed-in user can overwrite or delete any username.** `allow write` covers update and delete, so someone could point another user's username at their own account directly through the Firebase SDK, skipping the sign-up transaction. This is the takeover that Phase 0.4 only blocks inside the app.
- **`match /users/{userId}` doesn't cover subcollections.** The Phase 1 documents under `users/{uid}/games/...` would be denied, so the rule needs the `{doc=**}` wildcard.
- **`usernames` doesn't need to be publicly readable any more.** Login goes through the server route, and sign-up reads it while signed in.

Target rules:

```
match /users/{uid}/{doc=**} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
match /usernames/{name} {
  allow read: if request.auth != null;       // login lookups go through the server route
  allow create: if request.auth != null
                && request.resource.data.uid == request.auth.uid
                && request.resource.data.keys().hasOnly(["uid"]);
  allow update, delete: if false;            // usernames can't be taken over
}
```

**The `usernames` part was published on 2026-11-01.** Signed-out reads and writes now return 403, and username login still works through the server route. The `{doc=**}` change ships with the Firestore storage work. Phase 1 also moves the rules into a `firestore.rules` file in the repo, tested against the emulator and deployed with the Firebase CLI. Everything in this phase stays within the Spark plan's free limits: one upload is about 6–10 writes and one session about 6–10 reads.

### Username login through a server route

> **Built early (2026-11-01).** Username login had stopped working: the project's Firestore rules already block signed-out reads of `users/{uid}`, so the browser could no longer look up the email. The route, `src/lib/firebaseAdmin.ts`, and the login page change below are now in place, with the service account key stored base64-encoded in `FIREBASE_SERVICE_ACCOUNT_KEY`. The rule requiring sign-in to read `usernames` was published the same day. Still to do in Phase 1: make usernames case-insensitive (see below).

### Case-insensitive usernames

Some existing `usernames` documents contain capital letters (confirmed 2026-11-01), so this change needs a migration.

- **Storage:** the `usernames` document ID becomes the lowercased name. `users/{uid}.username` keeps the name exactly as the person typed it, for display.
- **Sign-up** claims `usernames/{name.toLowerCase()}`, so "Zach" and "zach" can't both be registered.
- **Login route** looks up only the lowercased name. Until the migration ran it also fell back to the exact name; that fallback was removed afterwards.
- **Migration script:** `scripts/migrate-usernames.mjs` runs once, locally, with the Admin SDK. It does a dry run by default and only prints counts and conflicts; `--apply` performs the changes. For each document whose ID has capitals:
  - If no lowercase document exists, create it with the same `{ uid }` and delete the original, in one batch.
  - If a lowercase document already exists for a different account (two people registered "Zach" and "zach"), skip it and list it. **The user decides** which account keeps the name. The script never chooses.
- **Order:** deploy the sign-up and route changes first, run the dry run, resolve any conflicts, run `--apply`, then remove the fallback. Test the whole sequence against the emulator before touching the live project.
- The Admin SDK isn't limited by `allow update, delete: if false`, so the migration needed no rule change. After it ran, the create rule gained `username == username.lower()`.

Today, logging in with a username reads `users/{uid}` to get the email *before* the user is signed in. The rules above block that read, and allowing it would let anyone read everyone's email address. Instead, the email lookup moves to the server:

- **New route `POST /api/auth/resolve-username`** (`src/app/api/auth/resolve-username/route.ts`). It takes `{ username }`, reads `usernames/{username}` and then `users/{uid}` with the Firebase Admin SDK, and returns `{ email }`. The browser never reads `users/{uid}` while signed out.
- **Admin SDK setup:** add `firebase-admin` and initialize it in `src/lib/firebaseAdmin.ts`, a server-only module guarded with `import "server-only"`. The service-account key is stored in a `FIREBASE_SERVICE_ACCOUNT_KEY` environment variable in `.env.local` and Vercel, with **no** `NEXT_PUBLIC_` prefix so it never reaches the browser.
- **Login page:** if the identifier has no `@`, call the route, then sign in with `signInWithEmailAndPassword` as before. Usernames are compared in lowercase.
- **Abuse protection:** the route returns the same generic "Invalid username or password" error whether or not the username exists, so it can't be used to check which usernames are registered. It also sets a basic per-IP rate limit.
- **Rules:** `usernames` no longer needs to be publicly readable. The route reads it through the Admin SDK, which bypasses security rules. Sign-up still has to check whether a username is taken, which it can do inside its transaction once the user is signed in. So `allow read` changes to `if request.auth != null`.

Returning the email to the client means someone who knows a username can find out that user's email. That's an accepted trade-off of username login, and it's far less exposure than making every email publicly readable. Removing it completely would need a custom-token sign-in flow, which can be added later if needed.

Option considered and rejected: storing the email in `usernames/{name}`, which would make every email publicly readable. Dropping username login was the other alternative; it was turned down in favour of keeping the current login experience.

**Done when** data uploaded on one browser shows up after logging in on another, and a user cannot read another user's documents.

---

## Phase 2: UI review and consistency pass

Go over every page before adding features, so Phases 3–5 build on one consistent set of pieces. The look stays the same (see "UI style"); this phase fixes what's broken or inconsistent and pulls repeated code into shared components. Reviewed 2026-11-02 in code and in the browser, at desktop and phone widths.

> **Built (2026-11-02) and tested on the emulators** at desktop and phone widths: sign-up, upload, every page, the phone menu and the account menu, with no console errors. [CLAUDE.md](../CLAUDE.md) describes the result. Every finding below is fixed except the weapon and artifact placeholder images, which stay until Phase 4 adds real icons. Weapon cards now also show who has the weapon equipped.

### Findings: broken or clearly wrong

- **404 page has no styling.** `not-found.tsx` is bare text and a plain button, with no header, footer or background.
- **Header on phones:** the "Gacha Savior" link gets squeezed to a couple of letters because the Features, About, Contact and account links take all the width.
- **Header flashes "Login" while auth loads.** The greyed-out "Login" looks like the user was signed out, then switches to their name a moment later.
- **`/profile` is a stub.** It just says "Profile page." and nothing links to it.
- **Footer says © 2024.**
- **Invalid HTML:** Home, About and Contact put a `<main>` inside another `<main>`.
- **Login form label** points at `id="email"`, but the input's id is `identifier`, so screen readers don't connect them.
- **Raw data keys on screen:** the artifacts page shows `hp_`, `critDMG_: 7.8`, `sands`; weapon and material names elsewhere are already made readable.
- **Dashboard error screen** (when the profile fails to load) drops the header, footer and background.

### Findings: inconsistent

- **Two primary button styles.** Login and Create Account use hand-styled indigo buttons and inputs; every other page uses the shadcn `Button`, whose default is near-black (slate-900).
- **Two kinds of dropdown.** `/characters` uses native `<select>`s; the dashboard uses the shadcn `Select`.
- **Page shell copied into every page.** About 20 lines (Header, gradient, white title bar, panel, Footer) are repeated in 13 files, with drifting padding (`py-8` vs `py-12`, panel `p-6` vs `p-8` vs `px-4 py-8 sm:p-8 lg:p-10`).
- **Two headings on the dashboard:** the page title "Dashboard" and then a large "Genshin Impact" heading inside the panel.
- **Loading text differs:** "Loading your data..." (protected pages) vs "Loading character data..." (`/characters`).
- **Weapon and artifact cards** show a placeholder image on every card, since no icons exist yet (Phase 4 adds them).

### Not a UI bug

- Some characters show "No weapon equipped." The Irminsul sample export has 15 characters with no weapon in the file (Amber, Lisa, Thoma and others); the Inventory Kamera export has none missing. The page could say "No weapon in your export" instead.

### Plan

**Decisions (2026-11-02),** chosen from side-by-side mockups:

- **Buttons:** primary buttons are indigo everywhere (`bg-indigo-600`, `hover:bg-indigo-700`), set once as the shadcn `Button` default rather than per page.
- **Phone header:** below the `sm` breakpoint, Features, About and Contact move into the ☰ side menu, above the game list. The bar keeps the logo and the account menu. Desktop is unchanged.
- **Profile:** build a simple `/profile` page (username, email, joined date from `users/{uid}.createdAt`, last upload), protected by `RequireAuth`, using the same row layout as About and Contact, and linked from the account menu above Logout.
- **Dashboard:** "Genshin Impact" becomes a smaller section heading (`text-lg font-semibold text-indigo-900`).

Then:

1. A shared `PageShell` component (title, optional actions next to the title, content panel) that every page uses, keeping today's look.
2. Fix everything under "broken or clearly wrong".
3. Unify buttons, inputs and dropdowns on the shadcn components.
4. Readable stat names through `STAT_LABELS` in `src/lib/genshin/stats.ts` (moved here from Phase 3, which reuses it).

**Done when** every page uses the shared shell and components, the phone header shows the full logo, and no page shows a raw data key.

---

## UI additions (chosen and built 2026-11-02)

Picked from side-by-side mockups after Phase 2, then built and tested on the emulators in light and dark: sign-up, drag-and-drop upload, the dashboard, roster gradients, every weapons control, the theme menu and the loading skeletons. [CLAUDE.md](../CLAUDE.md) describes how they work. Nine recent characters still need their rarity filled in (listed in CLAUDE.md); their portraits show a plain background until then. The Cards / Table switch is built from two buttons rather than the shadcn ToggleGroup, whose install needs an interactive npm prompt under React 19.

- **Dark mode**, as mocked: `next-themes` with Light / Dark / System in the account menu, and a moon icon button next to Login when signed out. The gradient becomes `indigo-950` → `purple-950`, panels and the title bar dark slate, headings `indigo-200`; buttons stay indigo, showcase slots keep a low-opacity indigo tint, unowned characters stay greyed out.
- **Rarity styling: in-game gradients.** 5★ portraits get a gold gradient background and 4★ a purple one, on the roster, showcase and character pages. Needs a `rarity` field on each `GENSHIN_CHARACTERS` entry.
- **Upload area: drop zone + compact bar.** Before the first upload, a drag-and-drop zone with a "How do I export my account?" section. After it, a compact bar (last upload, counts, "Upload new export" button). A confirmation message after each successful save.
- **Weapons page: cards and table, with a toggle.** A toolbar with search, sort, an All / Equipped / Unequipped switch and "Group copies" (×N), plus a Cards / Table view toggle. Cards show level and refinement badges and who has the weapon equipped; the table has sortable columns.
- **Loading skeletons** shaped like the dashboard and the character grid, replacing "Loading your data...".
- **Logo: "GS" monogram** in a rounded indigo square, used in the header and as the favicon.
- **Home page: the roster wall** (option D, chosen after the first mockup felt too generic). A dark indigo hero filled with real character portraits on their rarity gradients, a few greyed out like the Characters page, fading to solid at the bottom behind the heading "Which of your characters did you actually build?", a one-line pitch, and "Create an account" / "See the features" buttons. Below it, three steps on the usual gradient: scan your account with Inventory Kamera or Irminsul, upload it here, look around. Signed-in visitors go straight to the dashboard.

## Games hub and per-game sections (built 2026-11-02)

Done ahead of Phases 3–5 so their new pages land in the right place. Chosen from a mockup (Hub A).

- `/dashboard` is now "Your games": a large Genshin Impact card (portrait strip, last upload, counts, showcase preview, "Open Genshin Impact") and "Coming soon" cards for Honkai: Star Rail and Zenless Zone Zero. Logging in lands here.
- The Genshin pages moved under `/genshin` (`/genshin`, `/genshin/characters`, `/genshin/weapons`, `/genshin/artifacts`), with a breadcrumb back to the hub and section tabs. Old addresses redirect.
- The ☰ picker opens a game's section; coming-soon games can't be picked.
- Phases 3–5 now add their pages under `/genshin` (e.g. `/genshin/weapons/[key]`, `/genshin/wishes`) and a tab in `GenshinShell`.
- Tested on the emulators: every redirect, the hub, tabs and breadcrumbs on each page, the picker, and a production build.
- The signed-out home page took in the Features page (from a mockup): rewritten feature cards under "What you can do", the sample dashboard, and a closing sign-up band. The header's Features link and "See the features" scroll there; `/features` stays for signed-in users.
- The overview's count cards dropped their "View all" buttons, which duplicated the section tabs: each whole card is now the link (Option A from a mockup).

---

## Phase 3: Artifact analysis

Rebuild `/artifacts` from a plain list into a tool for finding good and bad artifacts.

### Scoring

```
CV = critRate_ × 2 + critDMG_         (taken from substats; the main stat is not counted)
```

The main stat is left out of the score; that's the common convention, and otherwise every crit circlet would score high. Score tiers for a level 20, 5-star piece:

| Tier | CV |
|---|---|
| Excellent | 40 and up |
| Great | 30 to 39.9 |
| Good | 20 to 29.9 |
| Low | under 20 |

The tiers live in `src/lib/genshin/artifactScore.ts` so they're easy to adjust. Pieces below level 20 show their CV with a "still leveling" badge, because they're still gaining substats.

### Page features

- A grid of cards showing the set, slot, main stat, substats with readable names (`critDMG_` becomes "CRIT DMG%"), level, rarity, CV with its tier colour, and who has it equipped.
- Filters for set, slot, main stat, rarity, equipped or unequipped, and locked or unlocked. Sorting by CV, level or set.
- A summary strip: the average CV of equipped artifacts, and how many unequipped level-20 pieces are below 20 CV (likely fodder).
- Readable stat names come from the `STAT_LABELS` map added in Phase 2 (`src/lib/genshin/stats.ts`), which Phase 4 reuses too.
- Set icons: `public/artifact-icons/` is empty today. Fill it from the Phase 4 build script, or show the set name until then.
- Large inventories (1,700+ pieces): start with pagination at 60 per page. Add a virtualized list only if the page actually feels slow. **Already in place (2026-11-02):** the page opens on equipped pieces grouped by character, and All / Unequipped load 60 at a time. Phase 3's filters and sorting should build on that toggle rather than replace it.

**Done when** the user can find their weakest unequipped pieces and best pieces in a few clicks, and every character's equipped artifacts show a CV.

**As built** (picks 1B, 2A, 3C, 4B from `.mockups/artifact-score.html`): circlets with a CRIT main stat show their CV but no tier, and stay out of Low and the fodder count, because they can't roll that stat as a substat (in the Irminsul sample the best of 88 reached 27.2). Lower rarities show a CV as "Not rated". The summary tiles sit under the Show row rather than above it, so that row doesn't jump when switching to Equipped.

---

## Phase 4: Character and weapon detail pages

### Game data, prepared at build time

`genshin-db` is far too large to import in a page. Instead, a script extracts only what we need:

- `scripts/build-game-data.mjs` reads `genshin-db` and writes `src/data/genshin/characters.json` and `weapons.json`. Each character gets its element, weapon type, rarity, region, base stats at key levels, talent names and descriptions, and constellation names. Each weapon gets its type, rarity, base ATK, substat curve, and passive at each refinement.
- It runs from `npm run data:genshin`. The JSON output is committed, so building the app never needs `genshin-db` installed.
- **Started early (2026-11-02):** the script exists and writes `src/data/genshin/artifactSets.json` (set names and 2-/4-piece bonuses, genshin-db 5.2.14, 63 sets, every set in the sample exports matched). The equipped artifacts view uses it to show each character's active 2-piece and 4-piece bonuses. This phase extends the same script with characters and weapons.
- Keys are matched with `normalizeCharacterKey`, and the script prints any roster character it couldn't match (for example, Traveler variants).
- After each game patch: update `genshin-db`, rerun the script, and commit the result.

### Character page (`/genshin/characters/[key]`)

**Started early (2026-11-04):** the talents with descriptions, all six constellations and base stats are built, and the signed-out quick view shows them too. [ARCHITECTURE.md](ARCHITECTURE.md) describes them.

- Header: portrait, name, element and weapon icons, rarity, level, ascension and constellation.
- **Talents**: the user's Normal Attack, Skill and Burst levels from the GOOD `talent` field, with names and descriptions from the game data.
- **Constellations**: all six, with the unlocked ones highlighted.
- **Equipped gear**: the weapon card linking to its page, and the five artifacts with their Phase 3 CV, plus active set bonuses (2-piece and 4-piece).
- **Stats**: base HP, ATK and DEF at the character's level. Full final stats with every bonus included would need a complete damage calculator, so that's out of scope; the page says "Base stats" clearly.

### Weapon page (`/genshin/weapons/[key]`)

A new route. It shows base ATK and the substat at its level, the passive at the user's refinement, and who has it equipped. It also lists other copies the user owns, since `/weapons` can show duplicates.

**Done when** every owned character and weapon has a full page, and the build script runs without unmatched keys apart from known ones.

**As built** (picks B and 1 from `.mockups/weapon-page.html`): the weapon page keeps the weapon on top and lists every copy in a table with its own numbers, so there's no chosen copy. The passive opens on the highest refinement owned, with a star on each one owned. The whole card or row in the Weapons list links to the page, and so does the weapon's name on the character page. How it works is in [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Phase 5: Wish history tracker

> **Done (2026-11-11).** Committed as `7e06a41` and deployed; how it works is in the "Wish history" section of [docs/ARCHITECTURE.md](ARCHITECTURE.md). Besides the plan below, it also reads paimon.moe Excel exports, and pressing a chart month with a 5★ finds it in the 5★ history.

### Import

- A new route, `/genshin/wishes`, with a UIGF JSON upload, and paimon.moe's Excel export as well (picked 2026-11-08: paimon.moe has no UIGF export, and UIGF tools only reach the game's last six months, so older history often exists only there). Support **UIGF v4** (the `hk4e: [{ uid, list }]` layout) first, and accept **v3** (`info` and `list`). Reject other games' sections with a clear message.
- **Merge, don't replace.** Pulls are identified by their `id`, so importing a newer export adds only the new pulls and keeps older ones the game no longer shows. The game only shows about 6 months of history, so keeping it is a key reason to use this feature.
- If an export contains more than one game account (UID), ask which one to import.

### Storage

```
users/{uid}/games/genshin/wishes/meta                 { uid, lastImportedAt, totals }
users/{uid}/games/genshin/wishes/{poolKey}_{n}        { items: Pull[] }   (at most 2,000 per chunk)
```

Pull history can reach thousands of entries, so it's chunked by pool, the same way artifacts are.

### Pools and pity

| Pool | `gacha_type` | Hard pity |
|---|---|---|
| Character Event | 301 and 400 (shared pity) | 90 |
| Weapon Event | 302 | 80 |
| Standard | 200 | 90 |
| Chronicled Wish | 500 | 90 |
| Beginners' | 100 | — |

### Features

- For each pool: current pity (pulls since the last 5★ and 4★), total pulls, number of 5★s, and average pulls per 5★.
- The 5★ history as a list showing how many pulls each one took, coloured by whether it came early or close to hard pity.
- On the Character Event pool: whether each 5★ won or lost the 50/50, worked out by comparing it with the standard 5★ roster from the Phase 4 data. Since version 5.0, the game's "Capturing Radiance" rule changes the odds after repeated losses, so the next pull's guarantee status is shown as an *estimate* with a short note.
- A simple pulls-per-month chart (using the dataviz guidance), added after the core stats.

**Done when** importing two overlapping exports gives the right merged total with no duplicate pulls, and pity matches what the game shows.

### Steps, and what finished means for each

A step is finished only when every box is checked. Each check is verified (run, opened or read back), not assumed, and the step's report lists the boxes with what showed each one.

1. **Logic** — done 2026-11-07
   - [x] `src/lib/genshin/wishes.ts` reads UIGF v4 (every UID) and v3, and rejects other games' files and non-UIGF files with a clear message
   - [x] Names and rarities come from `wishItems.json` by item ID, falling back to the export's own fields
   - [x] `mergePulls` adds by pull ID: an overlapping export adds only new pulls, and the same file twice adds nothing
   - [x] Pity per pool (5★ and 4★), both Character Event banners sharing one pity, average per 5★, the 50/50 and the next pull's guarantee
   - [x] Unit tests cover all of the above (`npm test` passes), plus merging the two made-up test exports
   - [x] Pity checked against real data: every 5★ and 4★ in the user's paimon.moe export matched
   - [x] `docs/ARCHITECTURE.md`, `CLAUDE.md` and the README credits updated
2. **Mockup** of `/genshin/wishes` (`.mockups/wishes.html`, 2026-11-08)
   - [x] Standalone HTML in `.mockups/`, open in the browser pane on the `mockups` server
   - [x] Option toggles at the top for each choice, plus Light/Dark, Desktop/Phone and Show/Hide changes, with what's new marked
   - [x] Numbers are real, worked out by `wishes.ts`, not typed in by hand (`.mockups/wish-data.js`, from the user's paimon.moe history and the merged test exports)
   - [x] Covers: the tab in the Genshin section, the import area, choosing a UID when a file has several, the result of an import ("N new wishes added"), each pool's summary, the 5★ history with pity and 50/50, the guarantee estimate and its note, the empty state and the signed-out view (plus a wrong-file error)
   - [x] Follows the UI conventions: current look, dark-mode partners, small text contrast, sentence case, "owned"
   - [x] Checked in light, dark and phone width with no overflow or console errors (all 48 state, data, size and option combinations checked for overflow)
   - [x] The user has picked an option for every choice: **1A** banner chips and stat tiles, **2A** rows with pity bars, **3A** a 50/50 chip on every 5★ with the next pull's estimate, **4A** an import bar above the stats, **5B** paimon.moe Excel files accepted too (2026-11-08)
3. **Storage** (`src/lib/genshin/wishStore.ts`, 2026-11-10)
   - [x] Pulls saved under `users/{uid}/games/genshin/wishes/` as in "Storage" above: a `meta` document and chunks of at most 2,000 pulls per pool (a 3,637-pull pool made `character_0` and `character_1`; unit tests for the split and read-back)
   - [x] Security rules allow only the owner (on the emulator, a second signed-in user was refused reading the meta and a chunk, writing and deleting)
   - [x] Deleting the account also deletes wish history (the delete route's `recursiveDelete` left no wish documents on the emulator)
   - [x] Deleting the GOOD upload keeps wish history (it's stored apart, so `deleteGenshin` doesn't touch it; the user agreed on 2026-11-10). Profile's Delete data panel gets its own "Delete wish history" (`deleteWishes`), added to step 5's boxes.
   - [x] Saved and read back on the emulators, including a merge over existing history (1,253 saved, then the newer export added 528 for 1,781 with no duplicate IDs and the same pity), and a smaller save deletes stale chunks
4. **Import**
   - [x] Upload on the wishes page accepts UIGF v4 and v3; errors show as an alert with a title and what to do next (on `dev:emu` 2026-11-10: v4 imported through the page, v3 by the unit tests on the same parser; a .txt, broken JSON, a GOOD file, another game's export and a fake .xlsx each showed "Import failed" with their own next step)
   - [x] It also accepts paimon.moe's Excel export (.xlsx, read in the browser with no new library), with unit tests; those wishes have no IDs, so they match by banner, time, name and order within the same second, and a later paimon.moe or UIGF import over them adds no duplicates (the logic, 2026-11-10: `src/lib/xlsx.ts`, `parsePaimon`, `mergePulls`; the upload itself comes with the page)
   - [x] The user's own paimon.moe file imports with the same totals and pity as paimon.moe shows (read with the site's `readXlsx` and `parsePaimon`: 4,752 wishes, every 5★ pity matching, the same file again adding 0; to repeat through the page in step 5)
   - [x] A file with several UIDs asks which one to import ("Choose an account" with native radios; the arrow keys move the choice; picking a different UID than the saved one is refused with how to switch)
   - [x] Importing reports how many wishes were new; importing the same file again adds 0 ("No new wishes: all 1,253 wishes in this file were already saved.")
   - [x] The two made-up test exports, imported in either order, give the same total as the merge test (unit tests for every order; through the page: `wishes-paimon.xlsx` 1,253, then `wishes-newer.json` +528 = 1,781, then `wishes-older.json` +0; Firestore then held 1,781 wishes, every one with its real game ID)
5. **Page** (2026-11-10)
   - [x] `/genshin/wishes` with its `layout.tsx` title ("Wishes · Genshin · Gacha Savior"), a Wishes tab in `GenshinShell`, inside `PageShell`
   - [x] Every element the user picked in the mockup is there: 1A banner chips and five tiles, 2A rows with pity bars and 10 per page, 3A a 50/50 chip on every Character Event 5★ and the next pull's estimate, 4A the import bar above the stats, 5B .xlsx accepted
   - [x] Skeleton while loading, an empty state before the first import, and a signed-out view (the made-up history under the log-in banner)
   - [x] Profile's Delete data panel has "Delete wish history", confirmed in a dialog like the others (option A from `.mockups/delete-wishes.html`, picked 2026-11-10), and deleting the GOOD upload leaves wishes in place (on `dev:emu` with a throwaway account: after Delete upload, the GOOD document was gone and all five wish documents stayed and still showed on the Wishes page; Delete wish history then left none; the status line took focus both times)
   - [x] Long lists are paged; dark-mode partners, `aria-label`s and copy rules followed (lint and type check pass)
   - [x] Checked on `dev:emu` in light, dark and phone width with the `copytest` account, and pity matches the test data's expected numbers (Character Event 6 / 90, 8 / 10, 1,137 wishes, 17 5★, 66.5; Weapon 15, Standard 62, Chronicled 5; no sideways scroll at 375 px; every history icon loads)
6. **Pulls-per-month chart** (after the core stats; mockup first: `.mockups/wish-chart.html`, 2026-11-11)
   - [x] Mockup with options A (all wishes, one color), B (stacked by banner) and C (the chosen banner, with gold dots on months with a 5★), real numbers from `wishes.ts`, checked in 72 combinations of theme, width, data, option and range with no overflow or label overlap
   - [x] Colors run through the dataviz validator against the site's surfaces (white and `slate-900`): one color is `indigo-600` light / `indigo-500` dark (`indigo-400` failed the dark lightness band); B's four are the reference palette's first four slots (pass; aqua and yellow are under 3:1 on white, so the legend and table are required); the 5★ dot is `amber-600` in both modes (`amber-500` failed in dark)
   - [x] The user has picked an option: C (2026-11-11)
   - [x] Built in `WishStats` under the 5★ history (`src/components/WishesPerMonth.tsx`): columns at most 24 px with 4 px rounded tops, hairline grid, a 12 months / 2 years / All range, a hover and keyboard-focus tooltip per month, a legend (the banner's wishes and the 5★ dot), and "Show as a table" with every number (a focusable scroll area)
   - [x] Unit tests for the monthly counts (`monthlyCounts`: empty months filled, 5★ names, totals adding up on every pool; 53 pass); checked on `dev:emu` in light, dark and phone width, matching the logic's numbers (Character Event: 557 for 12 months with 9 dots, 1,092 for 2 years with 16, 1,137 all time; Weapon Event 290 with 5; Tab reaches each month and shows its tooltip; no console errors, no sideways scroll, no label overlaps at 375 px)
   - **Pressing a month with a 5★ finds it in the 5★ history** (the user's idea after trying the test build, 2026-11-11; mockup `.mockups/chart-click.html`)
     - [x] Mockup with options A (turn to the history page holding that month's 5★s, scroll, highlight the rows) and B (filter the history to that month with a "Show all" chip), checked with the user's data by mouse and keyboard, no console errors or overflow
     - [x] The user has picked an option: A (2026-11-11)
     - [x] Built: months with a 5★ are buttons (click, Enter or Space) whose name ends "Show in the history"; months without one stay as they are. Pressing one turns the history to the page holding that month's newest 5★, scrolls to it and highlights every 5★ row from that month (a fading flash, or a steady highlight with reduce motion on); the month stays tinted in the chart until another month, banner or history page is chosen
     - [x] Checked on `dev:emu` (with the signed-out sample, the same 1,781 test wishes `copytest` has) in light and dark, by mouse and keyboard: Feb 2024 turned to page 2 and highlighted Jean, Jan 2026 back to page 1 and Venti, Next cleared it, the live region announced each; the flash keyframes compiled (the user's reduce-motion setting gets the steady tint); no new console errors, no sideways scroll; lint and type check pass; `wishes.spec.ts` updated (not run)
7. **Tests and docs**
   - [x] Unit tests for any new logic; `npm test`, lint, `npx tsc --noEmit` and `npm run build` pass (2026-11-11: 53 unit tests; the build lists `/genshin/wishes`)
   - [x] E2E specs updated (import, pity shown, page in the `a11y` spec), run when the user asks (2026-11-11, at the user's request: all 70 passed in 5.5 minutes, the 61 from before plus 9 in `wishes.spec.ts`, with the Wishes page in the `a11y` spec in both themes)
   - [x] `docs/ARCHITECTURE.md` and `CLAUDE.md` describe what was built (done); README credits complete (UIGF and paimon.moe added); this phase is marked done once step 8 ships (done 2026-11-11)
8. **Release** (only when the user asks)
   - [x] Test build served on localhost for the user to check (2026-11-11, twice: before and after the chart-click addition)
   - [x] Committed (`7e06a41`), then deployed (2026-11-11), and the live wishes page and API routes checked: `/`, `/genshin`, `/genshin/wishes`, `/profile` and the sample wish files return 200; the account and username routes answer an empty request with 401; signed out, the live page shows the sample (6 / 90) and pressing Feb 2024 highlights Jean, with no console errors

## Phase 6: Version 1.1

> **Planned (2026-11-11).** Version 1.0 shipped with Phase 5. Phase 6 is the 1.1 release: a better showcase, a material planner and smaller additions that use data the site already has. Nothing here needs a new Firestore collection or a paid Firebase plan. Public profiles wait for a later version, once it's decided what they show and how sharing is turned on.

### Showcase slots that show the build

Today a slot on the Genshin overview shows the portrait, name, "Lv. 90 · C2", the weapon as a line of text and "Artifacts: 5 equipped". Each slot should show the build at a glance, from components the site already has:

- Total Crit Value with its tier colour, the same number as the Artifacts page's Equipped view (`critValue`).
- The weapon's icon with Lv / R chips (`WeaponIcon`), instead of the text line.
- Active set bonuses as small badges, such as "4-piece · Emblem of Severed Fate" (from `activeSets`).
- Talents as "9 / 10 / 10", as on the roster tiles.
- Five small artifact icons (`ArtifactIcon` size `xs`), with a dashed square for a missing piece.
- Layout B from the mockup: the portrait on the left with the name, level, constellation and talents beside it, then the weapon, the pieces, Total CV and the set bonuses.
- More, picked from `.mockups/showcase-ideas.html`: the sands, goblet and circlet main stats; CRIT Rate and CRIT DMG from artifacts; what's still missing (plain facts only); what changed since the last upload; Fill empty slots; reordering; a title per showcase; constellation dots; the weapon's passive on its name; and up to five showcases in tabs. Teams of four with elemental resonance, and Share, were left out for now.
- Two display settings the player can turn on: **element colors** (a soft tint of the character's element on each card, with a dot by the name; element colours are one of the places the UI style allows new colour) and **CV on each piece** (a small CV under each artifact icon in its tier colour). Both start off, which keeps today's indigo cards and Total CV only. Where the switches sit and where the choice is saved are settled in a second mockup.

The home page's sample showcase uses the same component, so it gets the same look.

### Featured build card

A larger card for showing off one character, the way a player would screenshot their build: a big portrait, level, constellation and talents, the weapon with its passive, all five artifacts with each piece's CV, the set bonuses and Total CV. Where it sits is a mockup choice: the top of the character page, a "Featured" spot above the five showcase slots, or both.

- **Stats stay honest.** Full final stats are out of scope (see PRODUCT.md). The card may show totals from artifacts only, labeled that way ("+62.2% CRIT Rate from artifacts"), and never presents them as the in-game numbers.
- **Save as image** is an option to decide in the mockup. It needs a library to turn the card into an image (credited in the README) and pairs well with public profiles later.
- **Splash art** would need new images (credited to HoYoverse); the first version uses the existing portraits.

### What changed since your last upload

When an upload replaces an earlier one, show what changed: characters and weapons added, level, constellation and talent increases ("Furina: talents 9/9/9 → 10/10/10"), and how many artifacts were added or removed. It's worked out in the browser from the data already loaded before the new file is saved, so it needs no extra storage, and it shows once, after that upload. The first upload has nothing to compare and shows the usual message.

Each showcase slot already shows its character's changes (built in step 1, from the `previousBuilds` snapshot saved with each upload), so this step adds the account-wide summary after an upload and can reuse `buildChanges`.

### Material planner

Pick a character, a target level and target talent levels, and see what's still needed, against the `materials` in the upload: each material with how many you have and how many you need, and what's missing first. A weapon gets the same with a target level.

- Costs come from `genshin-db` at build time, like the other game data: characters' `costs.ascend1`–`ascend6`, talents' `costs.lvl2`–`lvl10`, and weapons' ascension costs, written to a new JSON file by `scripts/build-game-data.mjs`. EXP books, Mora and weapon ore for levels are a separate question to settle in the logic step.
- Material keys in the export are matched to the game data's names with the existing `materialName` helpers.
- It's a planner, not a calculator: it counts materials and doesn't estimate resin or days.
- Where it lives (a section on the character and weapon pages, a new Planner tab, or both) is a mockup choice.

### Wish history additions

- Primogems spent: wishes × 160, shown as an estimate (some wishes were bought with Starglitter or bought outright).
- Character Event 50/50 record: won, lost and the win rate, next to the chips already on each 5★.
- Download your merged history as a UIGF v4 file, so it isn't kept only on the site.

**Done when** the showcase and build card show the build with CV in light, dark and phone width, the planner's counts match the game's costs for a few hand-checked characters and weapons, a second upload lists exactly what changed, and the downloaded UIGF file imports back with 0 new wishes.

### Steps, and what finished means for each

A step is finished only when every box is checked. Each check is verified (run, opened or read back), not assumed, and the step's report lists the boxes with what showed each one. The steps don't depend on each other except tests, docs and release, so their order can change; the user picks which comes first.

1. **Showcase slots**
   - [x] Mockup (`.mockups/showcase-slots.html`) with option toggles at the top, Light/Dark, Desktop/Phone and Show/Hide changes, using a real export's numbers (2026-11-11: layouts Today / A stacked / B side by side / C CV first, Indigo or Element card color, Total only or each piece's CV; Built team, Missing gear and 3 picked from the Irminsul sample export, CV from the site's `critValue` and `scoreTier`; wide, tablet and phone widths; all 288 combinations checked with no overflow or console errors)
   - [x] The user has picked an option for every choice: **1B** side by side; **2** element colors and **3** CV on each piece both become settings the player can turn on (2026-11-11)
   - [x] Mockup of the two settings' switches and where they're saved, and the user's pick: **A**, two switches on the right of the showcase heading (`.mockups/showcase-settings.html`), saved with the account (2026-11-11)
   - [x] Built in `src/components/Genshin.tsx` (the overview and the home page sample), with dark-mode partners, `aria-label`s and copy rules (2026-11-11: `ShowcaseSlot.tsx`, `ToggleSwitch.tsx`, `CvMini`; settings saved as `showcaseOptions` by `setShowcaseOptions`; lint, type check and 54 unit tests pass; the showcase e2e test now covers the switches and their saving, not run)
   - [x] Checked on `dev:emu` in light, dark and phone width: CV matches the Artifacts page's Equipped view for the same characters, empty and partly equipped slots look right, no sideways scroll or console errors (2026-11-11 with `copytest`: Yoimiya 163.2, Yelan 132.2 and Lynette 38.8 with her two missing pieces as dashed squares; both switches turned on, kept after a reload and read back from Firestore as `showcaseOptions`; the home page sample's switches work unsaved; no sideways scroll at 375 px; no console errors from the page)
   - [x] More ideas, all in one mockup (`.mockups/showcase-ideas.html`, 2026-11-11), each with its own toggle: main stats, build gaps, changes since the last upload, fill empty slots, CRIT from artifacts, reorder, your own title, constellation pips, weapon passive, several showcases, teams of four with elemental resonance (hand-written, since genshin-db has none), and Share; real data from the two sample exports; 1,512 combinations checked with no overflow or console errors. The user picked the first ten (2026-11-11); teams of four and Share are left out for now
   - [x] Dropping a card on another swaps the two instead of shifting the ones between (the user's request after the test build, 2026-11-11; `swapSlots` with a unit test; the arrows still move one place)
   - [x] Set bonus badges open their bonus text, like the weapon's passive (the user's request after trying it, 2026-11-11; checked on /features' sample: Blizzard Strayer's 2-piece and 4-piece text)
   - [x] The ten built (2026-11-11): `Showcase.tsx` (tabs for up to five named showcases saved as `showcases`, rename, delete, Fill empty slots, moving slots by arrows or dragging), `ShowcaseSlot.tsx` (constellation dots, weapon passive popover loaded on demand, main stats, CRIT from artifacts, build gaps, changes since the last upload from the `previousBuilds` snapshot saved with each upload), logic in `showcaseBuild.ts` with 8 unit tests (62 in all pass); lint and type check pass; the showcase e2e test extended (not run)
   - [x] Checked on `dev:emu` with `copytest` (2026-11-11): renamed to "Main team" (focus back on the pencil); a new showcase filled by Total CV with Skirk, Yoimiya, Mavuika, Ganyu and Razor (as the mockup); Skirk moved right twice by mouse and Enter with focus kept, and Razor dragged to slot 1; both showcases kept after a reload and read back from Firestore; deleting one asked first and put focus on the remaining tab; the weapon passive (Rust at R5, 80%) opened; after uploading the 2024 sample and then the 2026 one, Chevreuse showed Level 1 → 80, C1 → C6, Skill 1 → 8, a new weapon and Total CV +99.5; light and dark at phone width with no sideways scroll; /features' sample works without links; no console errors after a clean dev server start
2. **Featured build card**
   - [x] Mockup (`.mockups/build-card.html`, 2026-11-11) covering where it sits (A a dialog from the character page, B slot 1 featured on the overview, C both), the layout (three columns or stacked), the "from artifacts" totals and whether to offer Save as image (html-to-image, MIT); Furina, Yoimiya and Bennett from the Irminsul sample; 432 combinations checked with no overflow or console errors
   - [x] The user has picked an option for every choice: **C** both places, **three columns**, the **from artifacts** totals and **Save as image** (2026-11-11)
   - [x] Built, with any new library credited in the README (2026-11-11: `BuildCard.tsx`, the Featured card in `Showcase.tsx` loaded with `next/dynamic`, the character page's Build card dialog, `artifactTotals` and `mainStatValue` with unit tests (65 pass), `ArtifactSlotCard`'s `showMainValue`; html-to-image 1.11.13 (MIT) credited; e2e checks for Featured and the dialog added, not run)
   - [x] Checked on `dev:emu` in light, dark and phone width, with a fully built character, one with missing pieces and the Traveler (2026-11-11: the home page sample's Featured Ganyu, `copytest`'s Featured Skirk and Furina's dialog with Total CV 143.1 matching the showcase; the PNG came out right after two fixes, `includeQueryParams` and an image `Accept` header, checked by showing it on the page without downloading; no sideways scroll at 375 px.; Lynette's card shows "No flower" and "No plume"; the Traveler's, with no element picked, has the indigo strip and talents without names)
3. **Upload changes**
   - [x] Logic in `src/lib/genshin/` with unit tests: added characters and weapons, level, constellation and talent changes, artifact counts; nothing listed when the same file is uploaded twice (2026-11-11: `uploadChanges.ts` reuses `buildChanges`, counts weapons by key both ways, and matches artifacts by set, slot, rarity and main stat, first to an identical piece and then to one it could have been leveled into, since GOOD has no artifact ids; the Traveler matches whatever the export calls it; 8 unit tests, 74 in all pass; on the 2024 → 2026 samples: 18 new characters, 58 changed, 110 new weapons, 1,312 new artifacts and 60 gone)
   - [x] Mockup (`.mockups/upload-changes.html`, 2026-11-11: where A in the Saved message / B a panel below it / C a dialog, portraits or a text list, Total CV changes and used-up weapons shown or left out, the real sample upload, the same file twice and a first upload; 288 combinations checked with no overflow) and the user's pick: **B** a panel below the Saved message, **with portraits**, Total CV changes and used-up weapons both shown (2026-11-11)
   - [x] Built and checked on `dev:emu` by uploading the test export, then a changed copy (2026-11-11: `UploadChanges.tsx`, wired into the overview's upload; with `copytest`, the 2024 sample then the 2026 one showed 18 new, 58 changed, 110 new weapons and 1,312 new artifacts as the unit test does, Chevreuse's Level 1 → 80, Show all listing all 58; the same file twice said "Nothing changed since your last upload" with no panel; 2026 → 2024 also worked; light, dark and 375 px with no sideways scroll; closing moves focus to the page's main area and a reload clears it; no console errors; e2e test "a second upload lists what changed, once" added, not run)
4. **Material planner**
   - [x] `npm run data:genshin` writes the cost data; for a few characters and weapons the totals match genshin-db and the game (2026-11-11: `src/data/genshin/materialCosts.json`, 157 KB, each material listed once and referred to by number; 124 characters, the Traveler's talents for 7 elements, 254 weapons; no talent costs for the Wonderland Manekin. Checked: Furina and Bennett ascension 420,000 Mora, gems 1/9/9/6, 46 boss, 168 local specialty, common 18/30/36; one talent 1→10 1,652,500 Mora, books 3/21/38, common 6/22/31, 6 weekly boss, 1 Crown; Splendor of Tranquil Waters and Skyward Harp 225,000 Mora, 5/14/14/6, 23/27/41, 15/23/27; Favonius Sword 150,000 Mora. Irminsul exports leave out Mora (Inventory Kamera's include it), and genshin-db has no EXP tables, so EXP books, ore and leveling Mora aren't in this file)
   - [x] Planner logic with unit tests (have, need and missing per material, for level and talent targets) (2026-11-11: `materialPlanner.ts`, `planCharacter` and `planWeapon`; the user chose to count leveling too, so it holds the game's EXP per level (character 1→90 8,362,650; weapons 5★ 9,064,450, 4★ 6,042,650, 3★ 3,988,200, 2★ and 1★ to 70) from Snap.Hutao by DGP Studio (MIT, credited), books and ore valued from genshin-db's descriptions; 13 unit tests, 87 in all pass, including a full 5★ build to 90 and 10/10/10: 7,050,030 Mora and 419 Hero's Wit, and a 5★ weapon to 90: 1,131,445 Mora and 907 Mystic Enhancement Ore)
   - [x] Mockup (`.mockups/planner.html`, 2026-11-11: where A on the character page / B a Planner tab with saved plans and a total / C both, a table or progress bars, covered materials listed or folded away; real plans from the 2026 sample; 96 combinations checked with no overflow) and the user's pick: **C** both, with a **switch between the table and bars**, and covered materials **folded away** (2026-11-11)
   - [x] Built and checked on `dev:emu` in light, dark and phone width; no raw material keys shown (2026-11-11: `CharacterPlan.tsx`, `WeaponPlan.tsx`, `PlanTargets.tsx`, `MaterialList.tsx`, `WeaponPicker.tsx`, `/genshin/planner`, plans saved as `plans` on the Genshin document, no rules change needed; 4 more unit tests, 91 in all pass. With `copytest`: Chevreuse 80 → 90 with Skill 8 → 9 and Burst 1 → 9 showed the mockup's numbers (Fontemer Unihorn 20 / 3 / 17, EXP covered by the books, Mora not in the export); Add to planner, then "In your planner"; on the tab, Thrilling Tales of Dragon Slayers (Citlali's, by typing "thrilling citlali" and Enter) and Furina added through the dialog; the total added them up (Philosophies of Justice 32 / 2 / 30); kept after a reload and read back from Firestore; Edit, Remove, Escape and Cancel put focus back; the Bars choice carried over to the character page; Favonius Sword's page offered Kazuha's, the Traveler's and the unequipped copy and started on the unequipped Lv 1; plans kept through a new upload; signed out, the tab shows the log-in banner; light, dark, 375 px and 768 px with no sideways scroll (two fixes on the way: the table's screen-reader labels widened the page, and on phones the Have column now steps aside so Missing stays in view); the constellation buttons on character pages, too wide at 375 px since the C0 button, are narrower on phones; names only from genshin-db or the cost file, no raw keys; no console errors)
   - [x] Material icons (the user's request after trying it, 2026-11-11): `npm run icons:materials` downloads all 521 (Enka.Network, then Project Amber; credited); mockup `.mockups/material-icons.html` (none / 24 / 32 px, rarity color / soft grey / nothing, table and bars; 72 combinations checked), the user picked **32 px on the rarity color**; checked on `dev:emu` in the table and bars, light and dark, 375 px with no sideways scroll, every icon loaded and none fell back to the placeholder
5. **Wish history additions**
   - [x] Primogem estimate and 50/50 record, with unit tests, matching the user's paimon.moe numbers (2026-11-12: `wishSpending` (160 a fate; a Beginners' Wish ten-pull costs 8) and `fiftyFiftyRecord` (guaranteed 5★s left out of the rate) in `wishes.ts`, 2 unit tests, 95 in all pass. On the user's paimon.moe file: 4,752 wishes, about 760,320 Primogems (Character Event 3,320 / 531,200, Weapon Event 626 / 100,160, Standard 806 / 128,960); 50/50s 18 won, 16 lost (53%), 16 guaranteed. the user confirmed paimon.moe shows the same, 2026-11-12)
   - [x] UIGF v4 download, with unit tests; importing the downloaded file back adds 0 wishes (2026-11-12: `toUigf` writes UIGF v4.2 (uigf.org, updated 2026-01-29) with `uigf_gacha_type` 400 filed under 301 and `timezone` from the UID's server (`uigfTimezone`: 6 → −5, 7 → +1, others +8); paimon.moe pulls keep their 13-digit ids so they match on the way back; 2 unit tests; the user's own 4,752-wish file goes out and back through `parseUigfText` identical, no warnings, 0 added)
   - [x] Mockup and the user's pick (`.mockups/wish-additions.html`, 2026-11-12: 1 where Primogems and the 50/50 record go (A in the tiles / B a summary line / C its own panel), 2 where Download goes (A the import bar / B a "Keep a copy" section), 3 what to do with no UID saved, since paimon.moe files have none and UIGF needs one (A ask each time / B ask once and save it); with the user's real numbers; 288 combinations checked with no overflow or errors). The user picked **1A 2A 3A** (2026-11-12)
   - [x] Built and checked on `dev:emu` (2026-11-12: `WishStats.tsx` (Wishes tile "≈ N Primogems" in place of the last date, won / lost chips and the rate beside Next 5★), `DownloadDialog` in the Wishes page, `UploadBar`'s new `actions` slot. With `copytest`: 181,920 Primogems on Character Event, 5 won and 6 lost (45%); Download showed UID 800000001 and saved `gacha-savior-wishes-800000001-2026-11-12.json` (1,781 wishes, v4.2, timezone 8), which imported back as "No new wishes: all 1,781 ...". With a throwaway account (deleted afterwards) holding only the paimon.moe test file: no UID shown, the dialog put focus on "Your UID", refused empty and 5 digits with the error line, took 123456789, saved 1,253 wishes, left the account's UID unset, and the file imported back with no new wishes. Escape and Download put focus back on the Download button. Light, dark and 375 px with no sideways scroll; no console errors from the page. The signed-out sample shows the Primogems and 50/50 chips but no Download. e2e: the signed-out test checks the new text and a new test downloads and re-imports; not run)
6. **Tests and docs**
   - [x] `npm test`, lint, `npx tsc --noEmit` and `npm run build` pass (2026-11-12, after step 5: 95 unit tests, lint, type check and build all clean)
   - [x] E2E specs updated for the new pieces, run when the user asks (2026-11-12: the full run had 61 pass and 4 fail, 11 not run. Fixed: a real accessibility bug, the showcase's New showcase button sat inside the tablist (axe `aria-required-children`), so the tabs now have their own tablist beside it; the weapon page test now counts only the copies table, since the Plan section added a table; the upload changes test opens Show all before looking for Chevreuse, who is past the first eight. The three spec files then ran again: 48 of 48 pass, so all 76 tests have passed)
   - [x] `docs/ARCHITECTURE.md`, `CLAUDE.md`, the home page feature cards and the README credits describe what was built; this phase is marked done once step 7 ships (2026-11-12: ARCHITECTURE covers every Phase 6 module and component, CLAUDE.md's section list now names the showcase, build card, upload changes, planner and wish additions, README credits html-to-image, Snap.Hutao's EXP tables and the material icon sources; the feature cards mockup `.mockups/feature-cards.html` (A four across / B merge the two character cards / C More games soon spans two; 18 combinations, no overflow); the user picked **B**, built in `GenshinFeatures.tsx`: Characters, Weapons, Artifacts, Team showcase (now with Save as image), Material planner and Wish history in rows of three, and More games soon as a dashed strip; checked on /features in dark at desktop width and light at 375 px, no sideways scroll or console errors)
7. **Release** (only when the user asks)
   - [x] Security audit with Cloudflare's [security-audit-skill](https://github.com/cloudflare/security-audit-skill) (MIT), installed for this project only once steps 1–6 are done; the findings go to the user before anything is fixed (the user's choice, 2026-11-11) (2026-11-12: quick-profile run on 80f7b68, source review only since this PC has no OS sandbox; report in `~/security-audit-skill/gacha-savior-updated/run-1/`; no confirmed findings, three "needs validation" leads about usernames (anonymous lookup returns the email, the `usernames` rule allows listing, unlimited claims) plus hardening notes; shown to the user, who chose to fix all three leads plus three hardening notes)
   - [x] Audit fixes (2026-11-13): username login moved to the server (`/api/auth/username-login` checks the password and returns a custom token; `/api/auth/reset-password` sends reset links by username; `/api/auth/resolve-username` removed), so no email reaches the browser; `usernames` rules allow `get` but not list, and a claim only at sign-up alongside a new profile (the profile can no longer be deleted from the browser); delete-account removes every claim the account holds; emulator mode refused when `VERCEL_ENV` is production; `.vercelignore`; basic security headers. Checked on dev:emu: old route 404, wrong password and unknown name give the same 401 with no email, the right password returns only a token, reset by username creates one reset code, list/second claim/profile delete give 403, a throwaway account's two claims are gone after deletion, sign-up and username login work in the browser, headers present. New e2e checks in `auth.spec.ts` (not run). `firestore.rules` must be published with the deploy
   - [x] `package.json`'s version set to 1.1.0 (the UIGF download writes it as `export_app_version`) (2026-11-13: `npm version 1.1.0 --no-git-tag-version` changed `package.json` and `package-lock.json`; the Wishes page imports `version` from `package.json`, so downloads now say 1.1.0; nothing else in the site shows the version; 95 unit tests pass)
   - [x] Test build served on localhost for the user to check (2026-11-13: `npm run build` passed and `start` served it on :3000 with the real project. The user checked password reset, which showed the web API key blocked Firebase's own reset page at `gachasavior-f5987.firebaseapp.com`, so reset links failed on the live site since 2026-11-11; the user added that address and `gachasavior-f5987.web.app` to the key, and reset works. Every Genshin page, a character's build card, a weapon page, the Wishes Download dialog, Profile and Features opened with no console errors. On the user's request Save as image now always saves the three-column desktop layout (a hidden 1,200 px copy, a 2,400 px PNG), checked at 375 px. The user called it good to go.)
   - [x] Committed, tagged `v1.1.0`, deployed, and the live pages checked (2026-11-13: release commit `d47af95` tagged `v1.1.0`, README AI disclosure `429d140`, both pushed. The first `npx vercel --prod` was blocked because Vercel couldn't match the GitHub noreply commit email to the Vercel account; it deployed once the user connected GitHub in Vercel. Live: 16 pages return 200, `/characters` redirects, the old lookup route is 404, the new login and reset routes answer correctly, the account routes refuse requests without a sign-in, and the security headers plus Vercel's HSTS are sent. The user published `firestore.rules` in the console and logged in with their username on the live site. GitHub release "Gacha Savior Updated 1.1" published on `v1.1.0`.)

## Phase 7: Version 1.2

> **Planned (2026-11-15).** Version 1.1.1 is live. The user picked six ideas for 1.2: four everyday helpers built on data the site already has, a quick search, and one shareable feature. Four additions borrowed from other companion sites (paimon.moe, Genshin Optimizer, Akasha) were then folded into them, and coming-soon characters on the roster were added. On 2026-11-23 the user added step 9, turning plans on and off in the planner. Like Phase 6, nothing here needs a paid Firebase plan; notes and tags, keep marks and possibly the farming ticks add fields to the Genshin document. The other ideas are under [Later](#later).

### Today's farming list

Talent books and weapon ascension materials drop only on certain weekdays. Using the plans saved in the planner, show what's worth farming today: "Tuesday: Freedom books for Chevreuse and Kazuha (Domain of Mastery: Frosted Altar)", or "Nothing on your plans drops today" with the next day that has something.

- The weekdays and domain names come from genshin-db at build time (`daysOfWeek` and `dropDomainName` on each material; checked for Teachings of Freedom and Tile of Decarabian's Tower), added to the cost data by `scripts/build-game-data.mjs`.
- Only materials still missing count. A plan that's fully covered drops off the list.
- The day turns over at 4 AM server time, using the UID's server where one is saved (the same mapping as `uigfTimezone`), and the browser's local time otherwise, labeled that way.
- Where it sits (the Planner tab, the Genshin overview, or both) is a mockup choice.
- **A to-do list you tick off** (an idea from paimon.moe's to-do list): each line has a checkbox ("Freedom books done today"), and the ticks clear at the same 4 AM turnover. Whether ticks are saved with the account (every device) or in the browser (this device only) is a mockup choice.

### Turning plans on and off

On the Planner tab, a plan can be switched off without removing it (added at the user's request, 2026-11-23): its card stays with its targets, but its materials leave "Everything still needed" and today's farming list until it's switched back on. Turning all characters or all weapons off at once is part of it ("toggle between characters/weapons").

- Saved with the account, as a flag on each saved plan (`plans` on the Genshin document), so the overview's farming list and every device agree. No rules change expected.
- A plan that's off still shows its own "N short" on its card, and the character or weapon page still says it's in the planner.
- How the switch looks (a switch on each card, a checkbox, or an eye button), whether the whole-group controls are there, and whether plans that are off move to their own section are mockup choices.

### Artifact cleanup

Help with a 1,700-piece inventory by pointing out pieces that are likely safe to feed or throw away. Plain facts only, never a verdict on what a character needs:

- **Beaten by another piece:** another piece you own of the same set, slot, main stat and rarity is at least as high a level and has more CV. Only pieces with a CRIT substat can be beaten: one without was built for other stats (Energy Recharge, Elemental Mastery, HP or DEF on a support), and CV says nothing about it.
- **Unleveled and weak:** level 0 with little CV from its starting substats.
- **Low rarity:** 4★ and below (often kept as fodder).
- **Locked pieces are never listed**, and equipped pieces are listed only with their wearer named. The GOOD export already carries `lock` and `location`.
- It's a filter or view on the Artifacts page, paged like the rest of the inventory. Its exact shape is a mockup choice.
- The site only lists pieces. Nothing is deleted, since the data comes from the export.
- **Worth leveling?** (an idea from Genshin Optimizer, without its build search): for a piece below +20, the lowest and highest Total CV it could still reach, from its current substats, the upgrades it has left (one every 4 levels; a piece that starts with three lines spends its first on a fourth) and the game's roll values. Plain math, shown as a range ("CV 12.4 now, 12.4–55.2 at +20"), never a prediction.
- **Keep marks:** mark a piece "Keep" on the site and cleanup stops listing it, even when it isn't locked in-game. Saved with the account. GOOD has no artifact ids, so a mark is matched to the piece the way upload changes match artifacts (`uploadChanges.ts`: set, slot, rarity, main stat, then a piece it could have been leveled into); a mark whose piece can't be found after a new upload is dropped and the count of dropped marks is shown.

### Notes and tags on characters

Your own words on your own characters: a short note ("waiting on a better goblet") and tags you make up ("Abyss team A", "favorites"), shown on the character page and filterable on the roster.

- Saved with the account as one map on the Genshin document, keyed by character, like `plans`. Kept through new uploads. Check whether `firestore.rules` needs a change (plans needed none).
- Limits on note length and tag count, so the document stays small.
- Where the note goes on the character page, and how tags look on roster tiles, are mockup choices.

Settled with the user on 2026-11-26:

- **Owned characters only.** Characters in the upload get a note and tags; pages that show game data only (unowned, or signed out) have no editor.
- **Limits:** a note of at most 200 characters, at most 5 tags per character, each at most 20 characters, and at most 30 different tags on the account (about 40 KB at most).
- **The roster's tag filter shows characters with any of the picked tags**, as the element and weapon filters work within a group.
- **No tag manager.** Tags are added and removed on each character page, typing suggests the tags already in use, and a tag is gone once no character has it.
- **Preset tags** (added at the user's request after trying it, 2026-11-26): the tag box also suggests Abyss 1, Abyss 2, Imaginarium Theater, Stygian Onslaught, Favorites, Needs artifacts, Needs talents, Needs leveling and Exploration, in a "Suggestions" row below "Your tags", with the same "+ tag" buttons. A preset counts toward the 30 only once a character has it, and then it moves into "Your tags". No playstyle presets, since the roster's Playstyle filter covers those.
- **Favorites star** (added at the user's request, 2026-11-26, after step 3 was committed as `2d344dc`): a favorite is its own on/off mark per owned character, not a tag, so it takes none of the 5 tag slots and doesn't count toward the 30. "Favorites" leaves the preset tags, so there aren't two ways to do it (tags already named Favorites stay ordinary tags). It's toggled with a star button beside the character's name at the top of their page, one press with no editing. On the Characters page a favorite gets a star on its tile, a Favorites filter shows only starred characters, and starred characters sort first. Saved with the account beside the notes and kept through new uploads. How the star looks, where the filter sits and how "first" combines with the other sorts are mockup choices.

### Spare weapon copies

Weapons you own more than one copy of: how many are equipped and how many are spare, and what refining with the spares would reach ("3 Favonius Swords: 1 on Bennett, 2 spare. Could refine one to R3"). It uses the export's `location`, `lock` and `refinement`. It goes on the Weapons page, each weapon's page, or both (mockup choice).

Settled with the user on 2026-11-26:

- **Locked copies count as spare, marked locked.** The Feb 2026 sample locks nearly every copy (Favonius Lance: 3 equipped, 4 unequipped, all locked), so leaving locked copies out would show no spares at all. Locked spares get a note that the game needs them unlocked before refining.
- **4★ and 5★ only.** 1–3★ copies pile up as EXP fodder; they keep today's display.
- **Spares go to the equipped copies, best first:** the equipped copy with the highest refinement (then level) is refined until R5, then the next. With none equipped, the highest-level copy is the one kept and the rest are spare. Feeding a copy adds its own refinement (an R2 copy adds 2), never past R5; the lowest-level spares are used first, with as little wasted past R5 as possible. Spares left over after every equipped copy is R5 are just counted. Added at the user's request after trying it (2026-11-26): a copy the spares can't take to R5 says how many more copies it needs ("2 more copies needed for R5"), and an equipped copy below R5 that gets none says "no spares left for it".

### Quick search

One search box for any character, weapon, artifact set or material, which jumps to its page. It opens with Ctrl+K (⌘K on Mac) and from a search button in the header, which also covers phones.

- Built with shadcn's Command component (cmdk), credited in the README.
- Searches the game's names, not raw keys, and marks what you own.
- Works signed out, for the game data pages.

### Year in review

A one-page recap of the year, which you can save as an image like the build card (html-to-image is already a dependency): wishes and Primogems spent, 5★s pulled, the luckiest pull (lowest pity), the longest dry streak, the 50/50 record, and the month with the most wishes.

- The numbers come from the stored wish history, so it needs no new storage. Account facts (characters owned, best Total CV) were on the card at first and taken out at the user's request (2026-11-27). The site keeps only one earlier upload (`previousBuilds`), so it can't show growth across the year, and the page won't claim it does.
- It names no other product. It's called "Year in review".
- Which year to show (the calendar year, or a picker for every year the history covers), where it's reached from, and the image layout are mockup choices.
- With no wish history, it explains how to import one.
- **Luck compared with the odds** (inspired by Akasha's percentiles, without other players' data): "Your 5★s came at 58 wishes on average. The expected average is about 62, so you were luckier than about 60% of players." The expected numbers come from the game's published rates (0.6% base, a guaranteed 5★ by 90) plus soft pity from about wish 74, which HoYoverse doesn't publish; that part is community-measured, so the page calls it an estimate and the README credits its source. The percentile is worked out exactly from that model for the number of 5★s pulled, not from any other users.

Settled with the user on 2026-11-26:

- **The luck line covers the 90-pity banners together** (character event, standard and chronicled share one model). The weapon banner counts in the totals but gets no luck line.
- **Longest dry streak** is the most wishes on one banner without a 5★, counting a run still going at the end of the year (marked "still going").
- **Pity at the year's edges counts in full**, as on the Wishes page: a January 5★ counts the wishes made for it in December. Wishes and Primogems spent count only that year's wishes.
- **The odds model is GGanalysis** (OneBST, on GitHub): 0.6% until wish 73, then 6% more each wish, certain by 90. Its license and numbers are read from the project before it's credited.

### Coming soon characters

Upcoming characters on the character roster, so players see what's next: each shows only a portrait, the name and the version number ("7.3"). They aren't links, have no page, and can't be added to the showcase or planner.

- The user says which characters to show, and provides the portraits, when they're announced. They're hand-written data, not from genshin-db, kept in a small file of their own.
- Labeled as coming soon so they never look owned or released, in line with "Be honest about what's real".
- When `npm run data:genshin` brings in the patch and the character exists in genshin-db, they leave the coming-soon list and become normal characters.
- Where they sit on the roster (a strip above the grid, or the end of the grid) and how "coming soon" looks are mockup choices.
- Portraits are HoYoverse artwork, covered by the README's existing game content credit.

### Splash art on character pages

Each character's page shows their full splash art, the large character artwork from the HoYoLAB wiki (added at the user's request, 2026-11-15). Phase 6 left this out of the build card, since it needed new images; the first version of the build card kept the portraits.

- **Source:** each character's entry on the HoYoLAB wiki (for example Vodyanitsa, entry 11702). The example file is a 2,048×1,024 PNG with a see-through background (1.7 MB, or 318 KB when the wiki serves it as WebP), so it sits well on both light and dark pages and on an element tint.
- **Size:** about 125 of these as PNGs would add roughly 200 MB to the repo, and even as full-size WebP about 40 MB. So a script (`npm run images:splash`, like the icon scripts) downloads only missing ones, scales them down to the width the page needs and saves them as WebP. Linking straight to HoYoverse's servers instead would add nothing to the repo, but the page would break whenever they move a file, so it's not the plan.
- **Finding the files:** genshin-db has no splash art link (only a few characters have `cover1`/`cover2`), so the script needs each character's wiki entry. The logic step settles whether the wiki can be read by a script, or whether the user gives the links by hand like the 7.3 portraits.
- **The Traveler** has two (Aether and Lumine); which one shows is a mockup choice. A character with no splash yet keeps today's page.
- Where it sits (a banner at the top of the page, beside the details, or behind them), how it looks on phones, and whether the build card's Save as image uses it are mockup choices.
- Splash art is HoYoverse artwork, covered by the README's game content credit.

**Done when** the farming list matches the in-game weekdays for a few hand-checked materials and its ticks clear at the turnover, the cleanup view lists only pieces that meet its rules and never a locked or kept one, the "worth leveling" ranges match hand-worked examples, notes and tags survive a reload and a new upload, spare copies match the export for a few hand-checked weapons, search reaches every kind of page with the keyboard alone, the year in review's numbers match the Wishes page for the same year, and coming-soon characters show only portrait, name and version and can't be clicked, all in light, dark and phone width.

### Steps, and what finished means for each

A step is finished only when every box is checked. Each check is verified (run, opened or read back), not assumed, and the step's report lists the boxes with what showed each one. Steps 1 to 9 don't depend on each other, so the user picks which comes first.

1. **Today's farming list**
   - [x] `npm run data:genshin` writes the weekdays and domain for every talent book and weapon material; a few hand-checked against the game (2026-11-15: `materialCosts.json` gains `domains` (16, each an entrance and region read from genshin-db's domain, since a material names only the inner trial: "Domain of Mastery: Frosted Altar" is entered at Forsaken Rift) and `farming` (168 materials, 56 for each of Mon/Thu, Tue/Fri and Wed/Sat, all with Sunday); the existing fields are unchanged; checked against the game's schedule: Freedom Mon/Thu at Forsaken Rift, Ballad Wed/Sat there, Prosperity Mon/Thu at Taishan Mansion, Elegance Tue/Fri at Violet Court, Decarabian Mon/Thu at Cecilia Garden, Wicked Lieutenant Wed/Sat at Court of Flowing Sand, Forest Dew Mon/Thu at Tower of Abject Pride)
   - [x] Logic with unit tests: missing materials only, the 4 AM turnover by server, Sunday's "everything is open", the next day with something when today has nothing, ticks clearing at the turnover (2026-11-15: `src/lib/genshin/farming.ts` (`farmingDay`, `farmingList`, `currentTicks`, `toggleTick`); 9 tests in `farming.test.ts`: the data, the turnover on the Asia, America and Europe servers and in local time, Bennett's Resistance books on Tuesday with the Favonius Sword's Decarabian materials waiting for Thursday, Sunday, the next day (Wednesday → Friday), partly and fully covered plans, Bennett and Diluc sharing Philosophies, and ticks clearing at 4 AM; 107 in all pass, type check clean)
   - [x] Mockup with option toggles at the top (including where ticks are saved), and the user's pick (2026-11-16: `.mockups/farming.html` with `farming-data.js`, made by running the new logic on the Feb 2026 Inventory Kamera sample export with 5 character and 3 weapon plans: 1 where: A Planner tab / B overview / C both, 2 look: card per domain / checklist rows, 3 ticks: with the account / on this device, 4 other days: listed / folded / hidden; tried on Tuesday, Wednesday, Monday (nothing), Sunday and with no plans, with and without a UID; 1,920 combinations checked with no overflow or broken images. The user picked **C** both (the full list on the Planner tab, a short checklist on the overview), **1** a card per domain, ticks **with the account**, other days **folded**)
   - [x] Built and checked on `dev:emu` in light, dark and phone width: ticks kept after a reload and cleared after the turnover (by changing the clock in a test), no console errors (2026-11-16: `src/components/FarmingToday.tsx` on the Planner tab (full) and the overview (`compact`, not in the signed-out sample); ticks in `farmingTicks` on the Genshin document (no rules change), kept through new uploads; the cost file loads on the overview only when there are plans. Checked with `copytest` (wish UID on the UTC+8 server) and 8 plans written to it: with no plans the overview explains what the list does; on Monday it listed Cecilia Garden for the Royal Longsword (Lynette), 9 Fragments and 4 Dreams, which matches its ascension 3, with 7 domains under "Other days" on the game's days (Prototype Crescent's Elixir Tue/Fri at Lianshan, Favonius Lance's Dandelion Wed/Sat at Cecilia Garden); ticking saved `{ day: "2026-11-16", done: ["10:19"] }` (read back from Firestore), still ticked after a reload and on the overview; a tick saved for the day before read as unticked; with the page's clock moved 12 h ahead (04:16 server time) the list turned to Tuesday by itself, the tick gone, Furina's, Kazuha's and the Prototype Crescent's domains listed; light at 1280 px, dark at 1280 and 375 px (section 327 px wide, no sideways scroll, 21 images, none broken), no console errors or failed requests on fresh loads; lint, type check, 107 unit tests and `npm run build` pass; e2e planner test extended, not run)
2. **Artifact cleanup**
   - [x] Logic with unit tests for each rule, including locked, equipped and kept pieces (2026-11-24: `cleanupList` in `src/lib/genshin/artifactCleanup.ts`; "beaten" compares every piece owned, locked ones included, and names the best one that beats it (highest CV, then level); "unleveled and weak" is +0 with at most one CRIT line (first written as under 10 CV, which is the same on a 5★; changed to count lines after the step 2 review found two 4★ CRIT lines can start under 10), and a CRIT circlet only with no CRIT line; low rarity is 4★ and below; a piece can meet several rules; tests for each rule and its edges (lower level, equal CV, another main stat, slot, set or rarity), locked and kept pieces never listed, equipped ones listed with the wearer. On the 1,717-piece Irminsul sample: 1,069 locked, 613 listed (523 beaten, 558 weak at +0, none low rarity), 24 of them equipped)
   - [x] "Worth leveling" ranges with unit tests: three-line and four-line starts, a +16 piece, a maxed piece, and a few worked by hand against the game's roll values (2026-11-24: `levelingRange`, 5★ only, with the game's CRIT rolls (Rate 2.72/3.11/3.50/3.89, DMG 5.44/6.22/6.99/7.77, so at most 7.78 or 7.77 CV a roll); worked by hand: four-line +0 at 15.6 → 15.6–54.5; three-line +0 with CRIT Rate 3.1 → 6.2–45.1 (the new line is CRIT DMG); three-line with both CRIT stats → 45.1; +16 at 28.0 → 35.8 with one upgrade left; a CRIT Rate circlet rolling only CRIT DMG → 44.25; a CRIT DMG circlet → 38.9; four lines without CRIT stay 0; null at +20 and for 4★; upgrades left at +3, +4 and +19; spot-checked on the sample: +8 with CRIT DMG 5.4 → 28.7, +12 at 13.2 → 28.8)
   - [x] Keep marks with unit tests: a kept piece still found after a new upload where it was leveled, and a dropped mark counted when it's gone (2026-11-24: `KeepMark` (set, slot, rarity, main stat, level, substats), `keepMarkFor`, `matchKeepMarks`, `toggleKeepMark`, `readKeepMarks`; matched with the upload summary's own helpers, now exported from `uploadChanges.ts`; tests: an unchanged piece found and left out of cleanup, a +0 mark found at +4 and updated to it, a gone piece and a lower-level look-alike dropped and counted, two identical pieces both kept, a +0 mark not taking the +20 piece a +16 mark needs (highest marks first, each to the lowest piece it fits), add and remove with twins, malformed saved marks skipped; 137 unit tests pass, lint and type check clean)
   - [x] Mockup and the user's pick (2026-11-25: `.mockups/cleanup.html` with `cleanup-data.js`, 56 real pieces run through the new logic from the Irminsul sample (613 listed of 1,717); 1 where: Today / A a "Cleanup" choice in the Show toggle / B a chip in All / C its own page from a tile, 2 pieces: 1 cards with a reason strip / 2 compact rows (about 48 px against 383 px cards), 3 worth leveling: A text / B text and a bar, 4 shown on: cleanup only / every piece below +20, 5 Keep: A a button with text / B an icon in the corner; also the dropped-marks note and the empty state; 960 combinations checked with no overflow or broken images. Neither sample has 4★ pieces, so that reason had no card. The user went with the recommended picks: **A** Show: Cleanup, **1** cards with a reason strip, **A** text, **cleanup only**, **A** a Keep button with text)
   - [x] Built and checked on `dev:emu` with a large export: a few listed pieces hand-checked against their reason, a Keep mark saved, kept after a reload and a new upload and read back from Firestore, paging works, light, dark and phone width (2026-11-25: a fourth Show choice "Cleanup (N)" (`ArtifactCleanup.tsx`), the card moved to a shared `ArtifactCard.tsx`, `keepMarks` on the Genshin document (`saveKeepMarks`, matched again by `save` on each upload, at most 1,000; no rules change), the Artifacts feature card mentions it. Checked in headless Chrome on `dev:emu`: as `copytest` (the 733-piece test export, with 4★ pieces) Cleanup (131), Beaten 75, Weak at +0 27, 4★ or lower 42, and none of its 366 locked pieces listed; the first card, Beidou's +20 Blizzard Strayer flower at 0 CV, names Xiao's locked +20 at 25.8 as the best piece that beats it, which matches the export by hand, and a +0 Thundersoother plume reads "can't gain CRIT by +20" with its four non-CRIT lines; Keep moved focus to Undo, Undo put the piece back and focus on its Keep button; two marks kept after a reload, and Firestore read back exactly those two without wearer or lock; uploading a copy of the export with the kept 4★ circlet leveled from +8 to +12 and the kept flower removed kept the circlet (Firestore: level 12) and showed "1 piece you marked Keep wasn't in your new upload"; paging 60 → 120 of 129, then 9 more; light and dark at 1280 px and 375 px with no sideways scroll, all 127 images loaded, axe-core clean, no console errors; copytest put back on its usual export afterwards. Then as `emptytest` with the 1,717-piece Irminsul sample: Cleanup (613), Beaten 523, Weak at +0 558, 4★ 0, the same as the logic; the view opened in about 0.5 s (`cleanupList` takes about 4 ms in Node); a Keep kept after a reload (612), paging to 120; that upload deleted again afterwards. Lint, type check and 138 unit tests pass; a new e2e test in `pages.spec.ts`, not run. Reviewed 2026-11-25 by fresh subagents against `docs/REVIEW_RUBRIC.md`, in 3 rounds: round 1 passed every rubric line and found 8 issues (weak-start counted by CV was wrong for 4★, so it now counts CRIT lines; a failed save could undo a later Keep and was silent; Undo focus lost on a second Undo and when un-keeping from Kept; a mark could go to a locked twin; the leveled pass could drop a mark that had a piece, now augmenting paths; the page limit carried into Kept; the dropped-marks note couldn't be dismissed), round 2 confirmed those and found 4 smaller ones (identical twins, an alert after a write that a later save carried, a rollback to marks never saved, Undo focus off the page), fixed in round 3: Undo saves the marks from before the press, a failed save puts back the last saved marks, focus falls back to the results line; a third, focused review of those found the bookkeeping right and one narrow case (a failed Keep save rolling back over marks a new upload had just saved), fixed by rolling back only while the screen still shows that save's marks for the same account. Rechecked as `copytest` on `dev:emu`: Keep and Undo twice on the same piece, Stopped keeping with Undo in Kept, Undo from the second page, focus right each time, no console errors; the three sample exports give the same counts as before; lint, type check and 141 unit tests pass. Then tried on the user's own account with the test build (2026-11-26): 704 of 2,187 listed, Keep kept after a reload and removed again, no console errors; but the top of the list was 0-CV support pieces (HP on Kachina, DEF on Yun Jin, ER and EM on Xilonen and Alyosha) shown as beaten, so on the user's pick a piece with no CRIT substat is no longer compared by CV ("beaten" needs at least one CRIT line). The Irminsul sample now gives Cleanup 605, Beaten 221, Weak at +0 558 (e2e test updated, not run), the test export 105, Beaten 43; 142 unit tests pass. Then, on the user's request, a "What the reasons mean" fold-out under the chips (option A of three in a mockup), explaining Beaten, Weak at +0, 4★ or lower, Kept and "Worth leveling?"; checked on the test build at 375 px in dark mode with no sideways scroll, and added to the e2e test)
3. **Notes and tags**
   - [x] Mockup and the user's pick (`.mockups/notes-tags.html`, 2026-11-26: 6,912 combinations checked with no overflow or broken images). The user picked **1B** a "Notes" panel of its own between the profile and Weapon, **2A** editing in place (note box with a counter, tag box suggesting existing tags, Save and Cancel), **3B** a small tag mark in the portrait's corner on roster tiles (tags in the tile's title and for screen readers), **4A** a "Tags" tick-box menu with counts beside Playstyle and Region (a Tags chip row in the phone Filters panel), hidden until there's a tag
   - [x] Built, with the rules checked (and published with the release if changed); limits enforced (2026-11-26: `characterNotes.ts` + 10 unit tests, 163 pass; `CharacterNotes.tsx`, Tags menu in `CharacterFilters.tsx`, tile mark on the roster. `firestore.rules` needs no change: `users/{uid}/games/genshin` is owner-only with no field checks, like `plans`. Limits: the note box stops at 200 characters (250 typed kept 200), the tag box turns off at 5 tags, tags stop at 20 characters, and `updateCharacterNote` refuses a 31st different tag, covered by unit tests)
   - [x] Checked on `dev:emu`: saved, kept after a reload and a new upload, read back from Firestore, roster filter works, light, dark and phone width (2026-11-26, headless Chrome as `copytest`: Furina's note and 3 tags saved and shown after a reload; Bennett's "abyss team a" saved as "Abyss team A"; Escape left the note unsaved; Firestore REST read back both entries; re-uploading `all-characters.json` moved `uploadedAt` on and both entries stayed; the Tags menu listed "Abyss team A 2", "Favorites 1", "Needs artifacts 1", and picking Abyss team A showed "Showing 2 of 124" with both tiles marked; the phone Filters panel has the Tags chip row; no sideways scroll at 1280 dark, 768, and 375 light and dark, reading and editing; no console errors)
   - [x] Favorites star: mockup and the user's pick (`.mockups/favorites.html`, 2026-11-26: 1,536 combinations checked with no overflow or broken images). The user picked **1A** an icon-only star button beside the name (outlined grey off, filled gold on), **2A** a gold star in the tile portrait's top-right corner, **3A** "★ Favorites" as a fourth Show choice, and **4B** a "Favorites first" switch beside the sort, on by default and remembered
   - [x] Favorites star built: the star beside the name turns on and off in one press and is announced (`aria-pressed`), only owned characters have it, "Favorites" is gone from the presets, with unit tests for the saved shape and the roster order (2026-11-26: `FavoriteStar.tsx` on the owned character page only, as `PageShell`'s new `titleAside`; `favorites` on the Genshin doc; `readFavorites`, `toggleFavorite`, `alignTravelerFavorite`, `favoritesFirst` (the ordering `buildRoster` uses) in 2 new unit tests, 170 pass; `PRESET_TAGS` no longer has Favorites, tested)
   - [x] Favorites star checked on `dev:emu`: kept after a reload and a new upload, read back from Firestore, the tile star, the Favorites filter and favorites-first order on the Characters page, light, dark and phone width (2026-11-26, headless Chrome as `copytest` on a dev server at port 3200: starring Furina and Nahida gave `["Furina", "Nahida"]` in Firestore, Nahida still starred after a reload, unstar and star again each one press; the name sort started Furina, Nahida, Aino with the switch on and Aino, Albedo with it off; two tile stars; Favorites showed "Showing 2 of 124"; re-uploading `all-characters.json` kept both; no sideways scroll at 1280 dark and 375 light and dark; no console errors)
4. **Spare weapon copies**
   - [x] Logic with unit tests: equipped, spare, locked spares, refinement reached (an R2 spare adds 2, never past R5), several equipped copies in order, none equipped, already R5, 3★ left out, read against the Feb 2026 sample for Favonius Lance, The Widsith and Sacrificial Sword (2026-11-26: `src/lib/genshin/weaponSpares.ts` (`weaponSpares`, picking spares with as little past R5 as possible, then the lowest levels); 9 tests in `weaponSpares.test.ts`: Favonius Lance gives Zhongli R4→R5 with 1, Iansan R3→R5 with 2, Chevreuse R2→R3 with 1, all 4 spares locked; The Widsith's 6 spares are all left over (both equipped copies R5); Sacrificial Sword gives Lynette R4→R5 with 1, 4 left over; a tenth test for the page's words; 152 in all pass, type check clean)
   - [x] Mockup and the user's pick (2026-11-26: `.mockups/spare-copies.html` with `spares-data.js` worked out by the real logic from the Feb 2026 sample (29 weapons with spares, 161 copies); 1 where: A both pages / B weapon's page only / C Weapons page only, 2 Weapons page: A a "Spare" choice in Show / B a fold-out summary, 3 weapon's page: A its own panel / B in the copies list; 768 combinations checked with no overflow or broken images. The user picked the recommended **A** for all three, with "uses 2 spares" reworded to say they're spare weapons for refinement)
   - [x] Built, no raw keys shown, lint, type check and build pass (2026-11-26: `src/components/WeaponSpares.tsx` (`SpareCopiesPanel`, `SpareCard`, `sparesOf`, `allSpares`), `spareWords` in `weaponSpares.ts`; Show gains "Spare" on `/genshin/weapons`, unequipped cards and rows say "Spare" or "3 spare", and each weapon's page has a "Spare copies" panel between Your copies and Plan; names come from `weaponName` and `formatCharacterDisplayName`; lint, type check, 152 unit tests and `npm run build` pass; new e2e test in `pages.spec.ts`, not run)
   - [x] Checked on `dev:emu` against the export for a few weapons (one with locked spares, one already R5, one with none equipped), light, dark and phone width, no console errors, axe-core clean (2026-11-26, headless Chrome as `emptytest` with the Feb 2026 sample uploaded: Spare view "Showing 29 weapons with spare copies (161 spare copies)", Favonius Lance's card and panel "4 spare copies, all locked", Zhongli's R4 → R5 with 1, Iansan's R3 → R5 with 2, Chevreuse's R2 → R3 with 1, and the lock note; The Widsith "Every equipped copy is already R5, so all 6 spares are left over."; The Bell (none equipped) "The copy you keep (Lv. 1) R1 → R5 · 4 spare weapons for refinement", 10 left over; Prototype Amber (2 equipped) has no panel; All view: the ×4 Lv. 1 card says "Spare", the table's Equipped by says "Spare"; axe-core found nothing on the four weapon pages and the table in light at 1280 px, and on the Spare view, All view and Favonius Lance's page in dark at 375 px; the Show group is 303 px wide on a phone; no sideways scroll, broken images or console errors)
   - [x] Reviewed by a fresh subagent against `docs/REVIEW_RUBRIC.md`, fixes in (2026-11-26, 1 round: every rubric line passed or was n/a, no logic bugs; fixed from its list: the Spare view hides "Group copies" and the Cards / Table switch, "(161 spare copies)", "both spares", "The copy you keep" in place of "Your best copy" when none is equipped, index keys, a stale test count. Kept on purpose: weapons newer than the game data get no spare count (their rarity is unknown, and guessing 4★ would count 3★ fodder too; `npm run data:genshin` after a patch fixes it), and spares are picked lowest level first even when one higher-level copy would do, as the step says)
   - [x] The user tries it on the test build (2026-11-26: on their own account, 29 weapons with spare copies (169 spare copies); "Looks good")
5. **Quick search**
   - [x] Mockup and the user's pick (2026-11-24: `.mockups/quick-search.html` with `quick-search-data.js`: every character, weapon, set and material with real names and icons, ownership from the Feb 2026 Inventory Kamera sample; 1 header: A icon button / B search field, 2 owned: A details / B "Owned" chip, 3 artifact set: A Artifacts page filtered / B panel in the search, 4 material: A panel in the search / B Planner tab, 5 empty box: A recently opened / B a hint; 2,048 combinations checked with no overflow, all icons loading except Prayers to Springtime, which has none on the site either. The user picked the recommended **A** for all five)
   - [x] Built, with cmdk credited in the README; no raw keys shown (2026-11-24: cmdk 1.1.1 (MIT, Paco Coursey) credited; `QuickSearch.tsx`, `QuickSearchDialog.tsx`, `ui/command.tsx`, `search.ts` with 5 unit tests (113 in all pass), `searchIndex.ts`, `artifactFilters.ts`, `setRememberedTabState`; every name comes from the game data's own names ("Amos' Bow", "Kaedehara Kazuha", "Philosophies of Justice"), never an export key; lint, type check and `npm run build` pass; new `e2e/search.spec.ts`, not run)
   - [x] Pages for characters and weapons you don't have (added 2026-11-24: quick search opens them, and signed out they sent you to Log in; the user chose to open them signed out with the game data only, as for one you don't own). Mockup `.mockups/unowned-pages.html` (1 content: Today / A game info / B game info and Lv 90 stats, 2 signed out: A log-in banner / B a line under the title, 3 signed in without it: A same page and a note / B today's message; 192 combinations checked with no overflow or broken images), then the user's pick, built, and checked signed out and signed in (the user picked the recommended **A** for all three: game info, the log-in banner, the same page with a note. Built in the two detail pages with `QuickViewBody` (`footer`/`stats` off) and `WeaponAbout`; checked headless on `dev:emu`: signed out, Furina's page shows the banner, title, chips, playstyle, reactions, lore, talents and constellations and no stats, Amos' Bow its chips and passive from R1, light at 1280 px and dark at 375 px with no sideways scroll, no broken images, axe-core clean, no console errors; an unknown name says "There's no character by that name."; signed in as a new empty test account (`emptytest`), both pages show the note; `copytest`'s own Furina page is unchanged, with its Build card and Plan; `auth`'s redirect test updated)
   - [x] Checked on `dev:emu`: Ctrl+K and the header button open it, keyboard-only reaches a character, weapon, artifact set and material, Escape returns focus, works signed out, axe-core clean, light, dark and phone width (2026-11-24, headless Chrome: signed out, the button opened it with the box focused and Escape put focus back on it; Ctrl+K from a focused link, then Ctrl+K again, closed it with focus back on the link; "fur" gave Furina under Characters and Heart of the Furnace and Thundering Fury under Artifact sets, Enter opened Furina's page and "amos" Amos' Bow's; recently opened listed them; "zzq" said there were no results. Signed in as `copytest`: "C6 · Lv 20", "4 copies", "R2 · Lv 90", "13 pieces"; Enter on Emblem of Severed Fate from the Artifacts page itself switched it to All, that set, 13 of 13, and cleared a 4★ filter left on; Philosophies of Justice opened its panel (Pale Forgotten Glory, Tue/Fri + Sun; "Furina needs 114"), and Back kept the text; Kazuha and Favonius Lance opened their pages; axe-core on the open search found nothing in light and dark at 1280 and 375 px; the dialog is 640 px wide at 72 px from the top on desktop and 359 px wide on phones; no sideways scroll, broken images, failed requests or console errors. Then, at the user's request after trying the test build, "Clear recent history" under the recently opened list: Tab from the box reaches it, Enter clears without opening anything and puts focus back in the box, the list stays empty after a reload, Escape on it still closes the search, axe-core clean)
6. **Year in review**
   - [x] Logic with unit tests: totals, luckiest pull, longest dry streak and busiest month for a year (2026-11-26: `yearInReview`, `wishYears` in `src/lib/genshin/yearInReview.ts`; tests in `yearInReview.test.ts`: only the year's wishes counted on every banner, Beginners' ten-pull at 8 fates, a January 5★ at pity 60 with 50 of its wishes in December, the December run "still going" in the year before, luckiest and longest across banners with Beginners' Wish never a streak, the 50/50 guaranteed by a loss the year before, the busiest month with all twelve listed; 177 in all pass, lint and type check clean. On the made-up `wishes-newer.json`: 2025 has 982 wishes, 157,120 Primogems, 17 5★s, Skyward Blade at pity 1, 81 wishes before Kamisato Ayato, 3 won / 3 lost / 3 guaranteed, March busiest)
   - [x] Luck model with unit tests: the expected average pity matches the soft-pity source, and the percentile for a few cases matches a simulation; the source credited in the README (2026-11-26: `fiveStarRate` is GGanalysis's `PITY_5STAR` (MIT, read from its `gacha_model.py`), average 62.297 as GGanalysis gives; `luckierThan` adds the distribution to itself once per 5★ (mid-rank, so ties count half); exact for one 5★ at wish 1 and 90, and within 0.005 of a seeded 60,000-player simulation for 5 5★s in 290 wishes and 12 in 800; credited in the README's Game content)
   - [x] Mockup and the user's pick (2026-11-26: `.mockups/year-review.html` with `year-review-data.js`, the real logic run on the merged test wish exports; 1 year: A every year / B this year only, 2 where: A a button on Wishes opening its own page / B the bottom of Wishes / C its own tab, 3 image: A tall / B wide / C square, 4 5★s: A every 5★ / B numbers only; also the no-history state; 2,592 combinations checked with no overflow or broken images. The user picked **1A** a chip per year, newest first, **2A** a "Year in review" button beside Download on the Wishes page opening `/genshin/wishes/year`, **4A** every 5★ as portraits with their pity, and for the image **both shapes with a toggle**: 9:16 (the tall layout, 540 × 960 CSS px, saved 1,080 × 1,920) and 16:9 (the two-column wide layout, 960 × 540 CSS px, saved 1,920 × 1,080))
   - [x] Built and checked on `dev:emu`: numbers match the Wishes page for the same year, the luck line says it's an estimate, the 9:16 / 16:9 toggle switches the card and both save with nothing cut off (a year with 17+ 5★s), Save as image comes out right, no-history state, light, dark and phone width (2026-11-27: `/genshin/wishes/year` (`page.tsx`, `layout.tsx` titled "Year in review"), `YearInReviewCard.tsx`, `useSampleWishes` shared with the Wishes page, a "Year in review" button beside Download (and above the signed-out sample's stats). Checked in headless Chrome on a `dev:emu` server at port 3200 (outside the pane): signed out, the Wishes page's button opens it with chips 2026 (so far), 2025 and 2024, the newest pressed; the years' wishes (22 + 982 + 777) add up to the Wishes page's 1,781, and 2025 reads 982 wishes, ≈ 157,120 Primogems, 17 5★s and 129 4★, 3–3 with 3 guaranteed, March 124, Skyward Blade on the first wish, 81 wishes before Kamisato Ayato, all 17 portraits, and "luckier than about 80% of players" with the estimate note, as the logic gives; Save as image gave 1,080 × 1,920 and 1,920 × 1,080 PNGs with nothing cut off (looked at), "Saved …" announced; as `copytest` in dark the account line "124 characters owned · best Total CV Rosaria, 99.1"; at 375 px no sideways scroll (card 325 px); as `emptytest` the no-history note with "Go to Wishes"; axe-core clean in light 1280, dark 1280, dark 375 and light 375; no console errors or broken images. New e2e test in `wishes.spec.ts`, not run. Reviewed by a fresh subagent against `docs/REVIEW_RUBRIC.md`: every line passed, five nits, four fixed (the saved picture's corners take the colour behind the card, the shape switch is off while saving, the status line is always in the page, and past 100 5★s the percentile uses a normal curve, within 0.01 of the exact sum at 101; 178 unit tests pass); kept on purpose: "(so far)" uses the browser's year)
   - [x] Shapes after the user tried the test build (2026-11-27, their request): named Vertical and Horizontal, with Square (1:1) and Tablet (4:3) added; until one is picked the shape follows the screen (phone Vertical, tablet Tablet, desktop Horizontal); and less empty space in the picture (the chart takes the height left over, the number tiles grow in the two-column shapes, Square has its own stacked layout). Checked headless on the test build, signed out: the default was Vertical at 375 px, Tablet at 768 and Horizontal at 1280, the switch fits at 375 px (310 px) with no sideways scroll or console errors; all four shapes saved for 2026, 2025 and 2024 (1, 17 and 9 5★s) as 1,080 × 1,920, 1,440 × 1,440, 1,600 × 1,200 and 1,920 × 1,080 PNGs with nothing cut off and no empty band (looked at); e2e test updated for the four shapes, not run. Then, at the user's request, the "Now: … characters owned · best Total CV …" line was taken off the card and the picture, and the page no longer reads the upload; all 12 shape and year pictures still fit with no empty band (rechecked on the test build); 178 unit tests pass
   - [x] Two more facts at the user's pick (2026-11-27, from a list of seven): **characters new to the wish history** that year with the constellations count, and the **best ten-pull** (`newCharacters`, `constellations`, `bestTenPull` in `yearInReview.ts`, 2 new unit tests, 180 pass). On the sample, 2025 has 22 new characters and 30 constellations, and its best ten-pull is Nov 5 on Character Event, Citlali with three 4★s. Checked headless on the test build: all 4 shapes for 2026, 2025 and 2024 fit with no overflow (Square first ran 27 px over, so its 5★s and new characters sit side by side); e2e test extended, not run. Then, at the user's request, the chart also grows on screen in the Tablet and Horizontal cards, filling the right column to the bottom (measured at 1280 and 900 px for 2025 and 2026: no gap under the right column; stacked at 375 px as before; the 12 saved pictures still fit; no console errors)
   - [x] The user tries it on the test build (2026-11-27: on their own account, through the shape, "Now" line, extra facts and chart changes above; "Looks good")
7. **Coming soon characters**
   - [x] The user has given the characters, their version numbers and portraits (2026-11-15: Anastasya and Danica for 7.3, portraits from HoYoLAB's character wiki, downloaded as 256×256 PNGs like the others; the user chose to keep the existing portraits rather than replace them all)
   - [x] Mockup and the user's pick (`.mockups/coming-soon.html`: where A strip above / B first in the grid / C strip below, look 1 dashed frame / 2 "Soon" badge / 3 grayed out, with no filters, filtered and signed out; 108 combinations checked with no overflow, broken images or focusable tiles). The user picked **A2** (2026-11-15)
   - [x] Built: portrait, name and version only; not a link, not focusable, not in the showcase picker, planner or search; labeled coming soon (2026-11-15: `COMING_SOON` and `upcomingCharacters` in `src/lib/genshin/comingSoon.ts`, `ComingSoonStrip` in the roster page; the strip is a list, not buttons or links, and isn't part of `GENSHIN_CHARACTERS`, so no other list sees it; e2e check added to the signed-out roster test, not run)
   - [x] A test (unit or e2e) shows a coming-soon character that's now on the roster is no longer listed as coming soon (2026-11-15: 3 unit tests in `comingSoon.test.ts`, 98 in all pass)
   - [x] Checked on `dev:emu` signed in and signed out, light, dark and phone width, with no console errors (2026-11-15: signed out, "Coming in version 7.3" with both portraits loaded and 0 focusable elements; Hydro, Not owned and Owned hide it and All brings it back; dark at 375 px with no sideways scroll; signed in as `copytest`, the strip sits above all 124 owned characters and "Skip to characters" still focuses Aino; no console or server errors; lint, type check and unit tests pass)
8. **Splash art on character pages**
   - [ ] A script downloads each character's splash art from the HoYoLAB wiki (or from links the user gives), skips ones already saved, and saves scaled-down WebP files; the total size is reported and agreed with the user before committing (2026-11-15: `npm run images:splash` (`scripts/fetch-splash-art.mjs`) reads the wiki's public page API (the character list, then each page's Gallery "Avatar" picture), saves `public/character-splash/<key>.webp` at 1,024 px wide and lists them in `src/data/genshin/splashArt.json`; 23.7 MB for all 124 (33.5 MB at 1,280 px); 29.4 MB after cropping. Waiting on the user's OK for the size)
   - [x] Every character on the roster has splash art, or is listed as missing with the reason (2026-11-15: all 124; the wiki's "Manekin" is mapped to the Wonderland Manekin; the wiki's seven element Travelers, Manekina and the two unreleased characters are reported as not on the roster)
   - [ ] Mockup with option toggles at the top (where it sits, phones, the Traveler, the build card), and the user's pick (2026-11-15: `.mockups/splash-art.html`, 1 where: A banner on top / B beside the info / C behind the info, 2 background: element tint / indigo / none, 3 phones: show shorter / hide, 4 build card: keep portrait / use splash art; Furina, Vodyanitsa, Zhongli, the Traveler and Clorinde for the range of shapes; 960 combinations checked with no overflow or broken images. The Traveler's art shows Aether and Lumine together, so no pick is needed. The user picked **B** beside the info, **no background**, **shown shorter on phones**, and for the build card **let the player choose** (2026-11-15))
   - [x] Built; a character without splash art keeps today's page; images load lazily and don't push the page's main content down while loading (2026-11-15: `getSplashArt` in `src/lib/genshin/splashArt.ts`; the About panel's right column from `lg` (416 × 320 px) and under the info below it (224 px tall), a fixed-height box with `object-contain`, lazy by default; the build card's Portrait / Splash art choice, saved as `showcaseOptions.buildCardPicture` (no rules change), on the Featured card and the character page's dialog, kept out of the saved PNG; e2e test extended, not run)
   - [x] Bigger art (the user's request after trying it, 2026-11-15: wide art like Alyosha's showed too small). Mockup `.mockups/splash-size.html`: layout Today / A half width beside the info and numbers / B half width beside the info only, the numbers in one row or with the talents under Level, Const. and Ascension, empty see-through edges kept or cropped (cropping shrinks Alyosha's 1,024 × 512 to 519 × 475 of actual picture; half the characters lose at least 15%), and sliders for the art's width, height and phone height; 8 characters; 1,152 combinations checked with no overflow or broken images. The user picked **A**, **talents under Level**, **cropped**, at their slider values: width 51%, height 540 px, phone 270 px (2026-11-15)
   - [x] Built (2026-11-15): `images:splash` crops the empty edges from the wiki's full-size file, then fits 1,024 px (29.4 MB for all 124, up from 23.7 MB since the cropped art keeps more detail), and names each file with a content fingerprint so `/_next/image` never shows a stale picture; the About panel's grid puts the art in the right 51%, 540 px tall, beside the info and the numbers, which go to two rows (`twoRows`); 270 px between the info and the numbers below `lg`. Checked on `dev:emu` with `copytest`: Alyosha (dark, 1280 px, art 580 × 540), Zhongli with a talent's description open in the left column, Illuga at 375 px (270 px, no sideways scroll), Vodyanitsa in light at 900 px; then, at the user's request, 440 px on tablets (`sm` up; checked at 768 px, phone still 270 and desktop still 540); the build card's splash art made bigger at the user's request (270 × 380 px, the weapon column 230 px; artifact cards measured at 205 px tall with either picture, so nothing wraps; saved PNG checked; 288 px square stacked on tablets, full width on phones); a normal rerun of the script skips all 124; no new console errors; lint, type check and 98 unit tests pass
   - [x] Build card placement (the user's request, 2026-11-15: still not happy with the build and Featured cards' splash art). Mockup `.mockups/build-card-splash.html`: Today (270 × 380 px in the first column), A art over the pieces in the right column (497 × 270 px, the portrait back in the first column), B art fills the right column (497 × 658 px in the dialog, 610 × 658 in the saved image) with the pieces in one row of five across the bottom, C a banner across the top (about 490 × 340 px), D a tall strip of art as the first column; dialog, saved image, tablet and phone widths; 7 characters; 280 combinations checked with no overflow or broken images. The user picked **B**, with the portrait added to the card and the Portrait / Splash art choice removed (2026-11-15). Second mockup `.mockups/build-card-b.html` for where the portrait goes: 1 above the name at 160 px, 2 beside the name at 72 px, 3 a 96 px badge on the art's corner; the desktop card is 1,061 px tall with each; 336 combinations checked with no overflow or broken images. The user picked **1** above the name (2026-11-15). Built: `BuildCard` puts the art in the third column and the pieces in a row of five when the character has splash art, and stacks the art first below `xl`; the `picture` / `onPictureChange` props, the Portrait / Splash art choice and `showcaseOptions.buildCardPicture` are removed. Checked on `dev:emu`: Alyosha's dialog at 1280 px (art 497 × 690 px, portrait 160 px, the five pieces 201 × 205 px each with nothing wrapping, no choice shown), the saved PNG 2,400 × 2,142 px (one row of pieces), the overview's Featured card (Skirk, art 547 × 693 px) and at 768 px (art 599 × 380 px on top, pieces in rows of three) and 375 px (art 293 × 300 px, pieces one per row), no sideways scroll; lint and type check pass; the e2e test now checks both pictures in the dialog (not run)
   - [x] Checked on `dev:emu` with several characters (a 5★, a 4★, the Traveler, the newest one) in light, dark and phone width, with no sideways scroll or console errors (2026-11-15 with `copytest`: Furina at 1280 px light (416 × 320 column, nothing below moved), Zhongli, the Traveler in dark at 375 px (Aether and Lumine under the info, 224 px tall, no sideways scroll); the build card switched to Splash art, its Save as image PNG (2,400 × 1,522, shown on the page, not downloaded) had the splash art and no Portrait / Splash buttons; the choice carried to the overview's Featured card after a full load, switched back there, and Firestore read back `buildCardPicture: "portrait"`; no console errors on fresh loads (two seen earlier came from hot reload mid-edit))
9. **Turning plans on and off**
   - [x] Logic with unit tests: plans that are off are read back and saved, left out of the totals and the farming list, kept through edits, and every plan of one kind switched at once (2026-11-23: `off?: true` on `SavedPlan`, `isPlanOn`, `setPlanOn`, `setKindOn` in `materialPlanner.ts`, `upsertPlan` keeps `off`; one new test in `materialPlanner.test.ts` (read back, anything but true reads as on, off and back on leaves no `off` field, an edit keeps it off, characters by kind with weapons untouched); 108 in all pass. The totals and farming list leave out plans that are off where they're built, checked on `dev:emu` below)
   - [x] Mockup with option toggles at the top, and the user's pick (2026-11-23: `.mockups/plan-toggle.html` with `plan-toggle-data.js`, the real planner numbers for 5 character and 3 weapon plans from the Feb 2026 Inventory Kamera sample, with "Everything still needed" and Tuesday's farming list worked out live as plans switch; 1 each plan: Today / A switch / B checkbox / C eye button, 2 groups: none / 1 Characters and Weapons switches / 2 Count: All / Characters / Weapons, 3 plans that are off: stay dimmed / move to "Turned off"; 384 combinations checked with no overflow or broken images. The user picked **A** a switch on each card, **1** Characters and Weapons switches, and plans that are off **stay, dimmed** (read back from their settings in the mockup))
   - [x] Built and checked on `dev:emu`: switching a plan off and on changes "Everything still needed" and the farming list (on the Planner tab and the overview), kept after a reload and read back from Firestore, keyboard and screen reader labels, light, dark and phone width, no console errors (2026-11-23, headless Chrome as `copytest` with 8 plans, Tuesday on UTC+8: all on, the farming list showed Pale Forgotten Glory, Taishan Mansion and Lianshan; Kazuha's switch pressed with Space kept focus, said "Kaedehara Kazuha is switched off.", dropped Taishan Mansion, and the totals read "7 of 8 plans added up (1 switched off)"; the Weapons switch dropped Lianshan, read "Weapons 0 of 3" and "4 of 8"; all kept after a reload, and Firestore read back `off: true` on exactly those four plans and no `off` field on the rest; the overview listed only Furina's domain; Kazuha's page still said "In your planner"; editing his targets kept him off; both group switches turned everything back on; 10 switches, each with a name ("Count Favonius Lance (Illuga) in the totals"); a plan that's off is dashed and grayed with "Off · 6 short" in dark; light and dark at 1280 px and 375 px with no sideways scroll or broken images, no console errors; e2e planner test extended, not run. The pane's tab was signed in to the user's own account from the test build, so these checks ran in the separate headless browser)
10. **Tests and docs**
   - [x] `npm test`, lint, `npx tsc --noEmit` and `npm run build` pass (2026-11-27: 180 unit tests pass, `eslint .` clean, type check clean, production build compiles with `/genshin/wishes/year` in it)
   - [x] E2E specs updated for the new pieces, run when the user asks (updated with each step: farming list and plan switches in `planner.spec.ts`, cleanup, notes and tags, favorites and spare copies in `pages.spec.ts`, `search.spec.ts`, coming-soon on the signed-out roster, the year in review in `wishes.spec.ts`. Run 2026-11-27 at the user's request: 80 passed, 2 failed and 6 didn't run after them; both were test bugs: the cleanup test found 6 Keep buttons with the same label ("Keep Noblesse Oblige plume") and now follows the piece by its id, and the signed-in search test typed before the dialog's box had focus and now waits for it. Rerunning `pages.spec.ts` and `search.spec.ts`: all 40 passed, so all 88 tests have passed)
   - [x] `docs/ARCHITECTURE.md`, `CLAUDE.md`, the home page feature cards and the README credits describe what was built (2026-11-27: ARCHITECTURE has every Phase 7 piece, with three stale lines fixed (Favorites still listed as a preset tag, the year in review's Square layout and shape count); CLAUDE.md's area list now names the farming list, plan switches, spare copies, Cleanup and Keep marks, splash art, notes, tags and favorites; the feature cards on `/features` and the home page now mention coming-soon characters, favorites, notes and tags, splash art, spare copies, switching plans off, today's farming and the year in review (checked at 1280 px light and 375 px dark, no sideways scroll or console errors); the README credits cmdk, GGanalysis and the splash art)
11. **Release** (only when the user asks)
   - [x] Security audit (run 3), with the findings shown to the user before anything is fixed (2026-11-26: quick, scoped to `e1521a5..2e34a93`, source-only, 10 agents; report in `~/security-audit-skill/gacha-savior-updated/run-3/`, findings and ledger validate. No confirmed findings; run 2's rename lead fixed; two leads need Vercel/Firebase facts: the per-instance IP limiter (from run 2) and reset emails vs the 150-a-day quota (new). Hardening notes shown to the user before any fix. On 2026-11-27 the user had two small ones fixed: the remembered recent-searches list must read back as a list and is forgotten on logout (checked headless on the emulators: a non-list value opened the dialog cleanly with no recent list; copytest's 2 recent items were gone after logout, in the still-open dialog too, no page errors), and `fetch-splash-art.mjs` downloads only from HoYoverse's hosts over https, with no redirects, up to 20 MB (checked with a fake fetch: 2 HoYoverse hosts pass; another host, http, a look-alike host and a 24 MB picture are refused). The rest go to Later)
   - [x] `package.json` set to 1.2.0, the README's version line updated, and a "Version 1.2, Month YYYY" step added to the About page's timeline (2026-11-26: `package.json` and `package-lock.json` 1.2.0, README "**Version 1.2.0**", About step "Version 1.2, November 2026" naming today's farming list, artifact cleanup, notes and tags, quick search and the year in review; after the bump 180 unit tests pass, lint and type check clean. Leftover sweep of `e1521a5..HEAD`: every commit uses the GitHub no-reply email, no logs, exports, local paths or debug code, `console.log` only in the data scripts)
   - [ ] Test build served on localhost for the user to check
   - [x] Committed, tagged `v1.2.0`, deployed, the live pages checked, and a GitHub release published (2026-11-27: release commit `2abdacc` tagged `v1.2.0`, pushed with all of Phase 7; `npx vercel --prod`; live: 18 pages return 200 including `/genshin/wishes/year`, `/characters` redirects (308), the About page shows "Version 1.2, November 2026", the account routes and username login refuse requests without a sign-in (401), the security headers and HSTS are sent, splash art and the coming-soon portraits load, Furina's page opens signed out with no console errors. `firestore.rules` unchanged since 1.1.1, so nothing to publish. GitHub release "Gacha Savior Updated 1.2" published on `v1.2.0`)

---

## Version 1.2.1: security fixes

> **Done (2026-11-27, released as v1.2.1).** Security audit run 3 (for 1.2) left two leads on the signed-out auth routes and some hardening notes. The user picked: shared rate limits in Firestore, one daily cap on reset emails covering both the email and the username path, the quick code fixes, the reset wording and rolling window, and the delete route's order. A full Content-Security-Policy stays under [Later](#later). It ships as a patch version, so the About timeline gets no step.

- **Shared rate limits.** The signed-out routes count tries in `rateLimits/{route}:{hashed IP}` through the Admin SDK (no rule matches it, so the browser can't reach it), as a rolling window of timestamps, so every server instance shares one count and a restart doesn't reset it. The limits stay as they are: 10 a minute for username login, 3 per 15 minutes for resets.
- **Daily reset cap.** The free plan sends 150 reset emails a day for the whole project. Email resets now go through `/api/auth/reset-password` too, and one counter (`rateLimits/resetEmails`, by Pacific day, when Google's quotas reset) stops at 100 a day, leaving room for the rest. Past it, every reset request (known account or not) gets "Password resets are paused until tomorrow".
- **Per-account cap.** Still 3 an hour, now a rolling hour and counted apart for the username path and the email path, so someone who knows a username can't block the email path. After a username reset, the message adds that resetting by email works too.
- **Delete route.** Writes a `deletedAccounts/{uid}` marker first, disables the login and revokes its sessions, then deletes. The rules refuse a new profile for a uid with a marker, so the browser can't recreate a profile (and claim a name) mid-delete. If a step fails, the marker goes and the login is enabled again, so the person can retry. Needs `firestore.rules` published.
- **Quick fixes.** Usernames are at most 64 characters (sign-up, rename and the signed-out routes). The service-account `JSON.parse` fails with a clear message. The `Referer` sent to Firebase comes from the site's own address rather than the request's Host. (Recent searches already check for a list and clear on logout, and the splash-art script already pins its hosts, refuses redirects and caps the size: both were done in 1.2.)

### Steps, and what finished means for each

1. **Fixes**
   - [x] Unit tests for the rolling window and the Pacific day, and `npm test`, lint and type check pass (2026-11-27: `src/lib/rateWindow.test.ts`, 7 tests: the window's edges and junk saved data, PST and PDT midnight, the daily cap, the username rules and 64-character cap, email shapes; 187 in all pass, lint and type check clean)
   - [x] On `dev:emu`: 11 username logins in a minute give a 429 on the 11th, and the count is in `rateLimits` (read back from Firestore) (2026-11-27, dev server on port 3100: ten 401s then 429; the right password from another IP still gets a token; the `rateLimits/login:…` doc holds 10 times)
   - [x] On `dev:emu`: a username's 4th reset in an hour sends nothing while its email path still sends; an email reset arrives in the emulator's list; with the daily counter set to 100, both paths say resets are paused (2026-11-27: four username resets from four IPs all answer `{ ok: true }`, 3 in the emulator's list; the email path makes it 4; an unknown email answers `{ ok: true }`, a malformed one 400; a 4th reset from one IP gets 429; `resetRequests/{uid}` holds `username` and `email` apart; with `rateLimits/resetEmails` at 100, the username, the email and an unknown name all get 429 "Password resets are paused until tomorrow")
   - [x] On `dev:emu`: deleting an account still works, leaves a `deletedAccounts` marker, and creating a profile for that uid is refused by the rules emulator (2026-11-27: delete 200; marker present; profile, claim and `resetRequests` gone; recreating the profile with the old ID token gets 403; a fresh account still creates its profile, 200. Test data removed afterwards)
   - [x] The forgot-password page in light, dark and phone width with no console errors (2026-11-27: dark at desktop width after a username shows the extra line "If nothing arrives, try again with your email address."; light at 375 px after an email shows the usual message only, no sideways scroll; no console errors)
   - [x] e2e specs updated for the new reset behavior (not run unless asked) (2026-11-27: `useOwnIp` helper; the email path still sends after the username cap; the username hint; not run)
   - [x] Fresh review against `docs/REVIEW_RUBRIC.md`, findings fixed (2026-11-27, 2 rounds. Round 1 passed the rubric and raised: a Firestore read per request could let one IP use up the free plan's 50,000 daily reads, fixed with an in-memory copy checked first; bursts giving 500, now 429; `auth/invalid-email` giving 500; `resetRequests` recreated mid-delete; an unsalted IP hash, now an HMAC; docs gaps. Round 2 confirmed those and found the memory pruning never pruned, fixed by storing when each entry expires; checks rerun after it. Left as documented: the per-account hit taken before the daily count in a race, writes under `users/{uid}/…` mid-delete, the timing difference)
   - [x] `docs/ARCHITECTURE.md` and `CLAUDE.md` describe the new behavior (2026-11-27: collections, rules, login, passwords, deleting, sign-up, the admin key, unit and e2e tests updated; `CLAUDE.md` needed no change)
2. **Release**
   - [x] The live `usernames` collection has no name over 64 characters (they could no longer log in by username); read-only check, with the user's OK (2026-11-27: listed the document IDs with the Admin SDK: 1 name, 10 characters at most, none over 64, none with `/` or `@`; the user also tried the test build and it works)
   - [x] README version line and `package.json` at 1.2.1, tests run again after the bump (2026-11-27: `npm version 1.2.1 --no-git-tag-version`, README "**Version 1.2.1**"; 187 unit tests, lint and type check pass; `npm run build` clean; test build signed out: 7 pages 200, username login with an unknown name 401, reset for an unknown name `{ ok: true }`, a malformed email 400, delete without a token 401, no server errors)
   - [x] Test build checked by the user, then committed, tagged `v1.2.1`, rules published, deployed and the live routes checked (each only when the user says) (2026-11-27: the user tried the test build; commit `af43574` tagged `v1.2.1` and pushed; the user published `firestore.rules` (the live ruleset, read back through the Rules API, matches the repo); `npx vercel --prod`; live: 17 pages 200, `/characters` 308, username login with an unknown name 401 (so the Firestore count works there), reset for an unknown name `{ ok: true }`, a malformed email 400, delete and rename without a sign-in 401, HSTS, `X-Frame-Options` and `frame-ancestors` sent)

---

## Phase 8: Version 1.3: redesign

> **Done (2026-11-28, released as v1.3.0; planned 2026-11-27).** The user wants a major change from today's look, which they find generic and "AI-generated", and not game-like enough. This is the one planned exception to "keep the current look" (goal 4). It covers the look, the page layout and the navigation of every page. Features don't change: every page keeps what it does today and only changes how it looks and how you get to it. The feature ideas first meant for 1.3 move to version 1.4 ([Phase 9](#phase-9-version-14-features)).

### What the user decided (2026-11-27)

- **Problem:** the indigo-to-purple gradient, white title bar and white panels read as a template ("AI-generated slop"), not as a site made for gacha players.
- **Direction:** not chosen yet. Three distinct directions are built as mockups on the same real pages, and the user picks one or mixes them. The feel they named: **Genshin's own menus** (ornate frames, warm accents, soft glows), **guide sites like Prydwen and Game8** (dense, scannable tables, strong section headers) and **polished apps like Linear and Raycast** (crisp type, quiet borders, restraint). Only the feel is borrowed: no layouts, art or UI copied from those sites or from HoYoverse.
- **Scope:** look, layout and navigation, for every page.
- **Stays:** the GS monogram and the name (they may be restyled), light, dark and System themes (each checked for contrast), and the home page's portrait wall. **Indigo doesn't have to stay** as the accent; each direction picks its own.
- **Fonts:** new free fonts are welcome, served from the site through `next/font` and credited in the README.
- **Rollout:** one release. Pages move over in groups on the emulators, and 1.3 ships only when every page is on the new design, so the live site is never half old and half new.
- **Unchanged rules:** WCAG 2.1 AA in both themes, sentence-case copy, the shadcn components (restyled through their theme variables rather than replaced), motion under 300 ms with a reduced-motion version, no paid Firebase plan.

### Steps, and what finished means for each

1. **Three directions, mocked up**
   - [x] `.mockups/redesign.html` with the usual toggle bar: Direction (A, B, C and Today), Page (home hero, Genshin overview, roster, a character page), Light / Dark, Desktop / Tablet / Phone, and an amber note explaining the selected direction; drawn with real data (the sample account and real character art), not made-up stand-ins (2026-11-27: data in `.mockups/redesign-data.js` from the public Inventory Kamera sample (Feb 2026): 91 of 124 characters, 336 weapons, 1,717 artifacts, Alhaitham's splash art for the character page; the farming line and the three "since your last upload" rows are sample content, labeled so in the note)
   - [x] The three directions are clearly different from each other and from today: each has its own palette, fonts, surfaces and navigation pattern, written up in one line each in the note (2026-11-27, made with the Impeccable skill: its direction roll (seed:bfe751aaa68e0b6a) assigned the capsule-machine lineup sheet. **A Lineup**: blue band and pill tabs, white rounded sheets, M PLUS Rounded 1c and Figtree, lineup numbers, owned checks and an element collection bar, red only for the next thing to do. **B Archive**: night-blue side rail, ivory and gold frames with diamond corners, Marcellus and Nunito Sans, element glow and constellation diamonds. **C Board**: neutral hairline panels, underline tabs and a command search, Geist and Geist Mono, a sortable roster board and a segmented pass for a character, orange only for changes)
   - [x] Every combination checked for sideways overflow and broken images, and text contrast in both themes measured at 4.5:1 or more (3:1 for large text); the counts reported (2026-11-27: 96 combinations (4 directions × 4 pages × 2 themes × 3 widths) with no sideways overflow and 0 of 3,012 images broken; contrast measured on 2,730 text elements (A, B, C and Today) at desktop width in both themes, all passing after two fixes (each direction's background overriding the frame's white, darker rarity gold in light themes); Impeccable's detector found nothing. Then a fresh design critique of each direction (three reviewers, 24 screenshots) and its fixes: A's owned checks blue so red means only the next action, lineup numbers by release order, the home page as the lineup sheet itself, a dense table style; B's element shown as an edge in light mode, a ledger table style for data, rarity and element on tiles, owned/all filter, a bottom tab bar on phones; C's departures-board header strip, 5★/4★ badges on every row, rarity in text for weapons, 3:1 control borders, a mark-as-seen control, the team as compact tickets, the pass without the filler code. Rechecked: 72 combinations with no overflow, 2,516 text elements with no contrast failures)
   - [x] The user's pick (one direction, or parts of several) recorded here, with what was taken from each (2026-11-27: the user liked **B** and asked for variations; of B1 Archive, B2 Codex and B3 Starfield they picked **B2 Codex**, whole: night, ivory and gold with element colors where an element is meant; light mode as ivory parchment panels with brown ink, dark mode as a warm night; a top bar with diamond separators and a gold diamond under the current section instead of a side rail (a bottom tab bar is not used; the top bar scrolls on phones); double gold-line frames for summary panels and a plain ledger table (gold header rule, 32 px rows) for data; Cinzel headings with a fading rule, Nunito Sans text; content centered at 1,180 px; element glow behind art in dark mode and an element edge in light mode; constellations as six linked diamonds. Taken from nothing else; A and C are set aside)
2. **Design system**
   - [x] The chosen direction written down as a design system (colors for both themes with their contrast ratios, the type scale and fonts, spacing, radius, borders and shadows, motion, and how element and rarity colors are used), in `docs/DESIGN_SYSTEM.md`, replacing [UI style](#ui-style) once 1.3 ships (2026-11-27: the B2 tokens from `.mockups/redesign.html`, with every text pair measured: 0 below 4.5:1 on ground and panel in either theme, control borders and focus rings 3:1 or more; text-safe shades added for each element and rarity in light mode; reviewed against the rubric in 2 rounds)
   - [x] The tokens in `globals.css` and `tailwind.config.ts`, the shadcn theme variables restyled, and the fonts loaded with `next/font` and credited in the README (2026-11-27: Cinzel and Nunito Sans replace Inter; the shadcn components' hard-coded indigo, gray and red classes replaced by theme variables; colors take opacity modifiers; `npm run build`, lint and tsc pass. Pages not yet moved over show a mix until steps 3 to 6)
   - [x] A hidden `/dev/design` page (not linked, only in development) showing every token and restyled component in both themes, checked with axe-core (2026-11-27: both themes side by side, the floating parts following the site theme; production build serves the 404 page there. axe-core (WCAG 2.1 A and AA) found 0 violations in light and dark at 1280 and 375 px, with no sideways overflow, no console errors and 0 broken images; 0 with the dialog and the popover open. With a dropdown menu open, axe reports `aria-hidden-focus` on `<main>`: Radix hides the page while its modal menu holds focus, so nothing hidden can be reached. The site's own three dropdowns (header, character filters, showcase) do the same; step 3 decides whether the account menu becomes non-modal)
3. **New shell and navigation**
   > The user's picks (2026-11-27): the dark top bar's middle shows the **site links** (Your games, Features, About, Contact) outside a game and **the game's sections** inside one; the left side becomes a **game menu on the brand** ("GS · Genshin Impact ▾": Your games, the games with Honkai and ZZZ as coming soon, About, Contact), replacing the ☰ sheet; the **title sits on the parchment** (breadcrumbs, then the Cinzel title with a fading gold rule, actions on the right, inside the 1,180 px column), with no white band; the dropdown menus become **non-modal**, so axe no longer reports the hidden page.
   - [x] A mockup of the shell (`.mockups/shell.html`) approved by the user (2026-11-27: approved with one change, on phones a ☰ button opening the links as a menu instead of a scrolling row, added to the mockup; 192 combinations, then 24 phone ones with the menu, no overflow or broken images)
   - [x] `PageShell`, `CenteredPage` and `PageFrame` rebuilt on the new system, with the navigation the user picked (for example a sidebar for the game sections) and its phone version (2026-11-27: top bar with game menu and site/section links, one row from 1,280 px, a second row below, a ☰ menu on phones; title on the parchment; footer with About and Contact. Known: at exactly 1,280 px a 20-character username cuts about 12 px off "Genshin Impact")
   - [x] The header pieces still work: the logo, quick search (Ctrl+K), the account menu, the theme choice, Log in, the skip link (2026-11-27, on the emulators with `copytest`: logged in, opened the account, game and phone menus, keyboard order skip link → home → game menu → links → search → account; theme is now radio items in the account menu)
   - [x] Checked on `dev:emu` in both themes at 375, 768 and 1280 px: keyboard order, focus rings, no sideways scroll, axe clean, no console errors (2026-11-27: 9 pages signed in and out × 2 themes × 3 widths, plus 1,024 and 1,279 px, with every menu open: the shell (top bar, breadcrumbs, title, footer, menus) has 0 axe violations, no overflow, no console errors except the 404 page's own 404. Page bodies still on the old look have contrast failures on the parchment, left for steps 4–6. Rubric review: 2 rounds)
4. **Pages, group 1: home, hub, account and info**
   - [x] A mockup of the ten pages on Codex (`.mockups/pages1.html`) approved by the user (2026-11-27: "looks great"; 60 combinations with no overflow or broken images. The user then asked how other games would look: `.mockups/game-themes.html` showed Star Rail and ZZZ themes over the same layout, and the user chose to **keep Codex** and add **game themes** later, saved the planned Star Rail and ZZZ section names in `GAMES`, and asked for a **Game theme (preview)** choice in the account menu to try them on the whole site)
   - [x] Home (with the portrait wall), dashboard, log in, create account, forgot password, profile, about, contact, features and the 404 page on the new design (2026-11-27, as in `.mockups/pages1.html`; the sample overview inside Home and Features keeps its old look until step 5. Also the Game theme (preview) in the account menu, the user's request: Star Rail and ZZZ colors, fonts, ornaments and frames over the whole site)
   - [x] Each checked as in step 3, and the e2e specs' expected text updated where copy changed (2026-11-27 on the emulators with `copytest`: 8 pages signed out and 3 signed in, light and dark at 1280, 768 and 375 px: 0 axe violations on the pages themselves, no sideways scroll, no console errors; the only axe findings are inside the sample overview (22 in light, step 5's work). The same pages in the Star Rail and ZZZ previews at 1280 and 375 px: also 0 (run before the preview became signed-in only; About rechecked signed in, both previews, both themes: 0). Reviewed in 2 rounds. No copy the e2e specs read changed: labels became visible with the same names, "Step 1" text is now for screen readers)
5. **Pages, group 2: Genshin browsing**
   > The user's choice (2026-11-27): the overview, roster and character page follow the B2 Codex views already approved in `.mockups/redesign.html` (step 1); a new mockup covers only what B2 didn't draw: the weapons list and weapon page, the build card, today's farming list, notes and tags, and the plan section.
   - [x] A mockup of the parts B2 didn't draw approved by the user (2026-11-27: `.mockups/pages2.html`, approved as drawn: weapons as cards, ledger and spare cards with rarity-edged icon tiles; the weapon page in a double frame with the R1–R5 passive switch; the build card as a Hydro-accented double frame; today's farming with gold check boxes; notes with square tag chips; the plan panel. Missing counts become bold ink and covered ones a gold ✓ instead of red and green, and the "more copies needed" note gold instead of amber. 66 combinations with no overflow or broken images, 3,220 text elements at 4.5:1 or more)
   - [x] Genshin overview (showcase, build card, farming list, upload changes), roster, character pages (splash art, notes, tags) and weapons (list and pages) on the new design (2026-11-27, as in `.mockups/redesign.html` (B2) and `.mockups/pages2.html`; a new `panel="ground"` puts these pages on the parchment. Shared parts moved too, so the dense pages in step 6 start partway: item icons as rarity-edged tiles, filter chips, segmented controls, switches, CV chips, set bonus badges, artifact slot cards, pickers and the quick search)
   - [x] Each checked as in step 3, with the 1,717-artifact sample and the signed-out sample versions (2026-11-27 on the emulators: 10 signed-in views with `copytest` (overview, roster, a character page, the Traveler, weapons as cards, table and spare, a weapon page, the build card dialog, notes being edited) and 6 signed-out pages (home and Features with the sample overview, roster, weapons, a character and a weapon page), light and dark at 1280, 768 and 375 px: 96 combinations with 0 axe violations (the sample overview's 22 light-mode findings are gone), no sideways scroll, no broken images, no console errors. The same 9 views with the 1,717-artifact Irminsul sample uploaded to `emptytest` (deleted again afterward): 54 combinations, 0. The 10 signed-in views in the Star Rail and ZZZ previews at 1280 and 375 px: 80 combinations, 0. Rubric review in 2 rounds: fixed a red Total CV drop (now bold ink), the build card's frame inside the dialog and the framed home sample (a plain panel there), element and rarity text on the hover fill (turns ink), two faint separators and heavier ledger rows; rechecked, 96 combinations, 0)
6. **Pages, group 3: the dense pages**
   > Mockup `.mockups/pages3.html` (2026-11-27): Artifacts (Equipped, All, Cleanup), Planner, Wishes and Year in review on Codex, 60 combinations with no sideways scroll or broken images. The user's picks (2026-11-28): **2A pity bars**, one gold bar with a soft pity mark at 74 and the band in words, and **3A year card**, following the site theme. After the build, the user looked through the whole mockup and approved it ("looks good").
   - [x] Artifacts (with cleanup), the planner, wishes and the year in review on the new design, paging kept (2026-11-28, as in `.mockups/pages3.html`, all on the parchment (`panel="ground"`): Equipped rows as ivory panels with Cinzel names and a gold Total CV under a gold-ruled pinned header; summary and wish tiles with gold Cinzel numbers; cleanup's Kept as the ink pressed state, the dropped-marks note with a gold left edge, the save error red; plan cards "N short" in bold ink and "✓ Ready" in gold, plans switched off dashed on the muted fill; the import notice with a gold edge; 50/50 tags Won ink, Lost plain, Guaranteed muted; pity bars one gold bar with a mark where the Soft pity band starts (70 on 90 banners, 60 on Weapon Event: the user's own band ranges from Phase 5 rather than the mockup's 74, so the mark and the band words agree); the chart gold with ink diamonds and the tooltip in the top bar's colors; the year card a double frame following the theme, in the saved image too. Paging kept: 60 artifacts, 10 history rows)
   - [x] Each checked as in step 3 (2026-11-28 on the emulators: 7 signed-in views with `copytest` (Equipped, All, Cleanup with the help open, Planner, Wishes, the Download dialog, Year in review) and 4 signed-out pages, light and dark at 1280, 768 and 375 px: 66 combinations with 0 axe violations after one fix (the planner's material table scrolls sideways on phones, so it now takes focus), no sideways scroll, no broken images, no console errors. The three artifact views with the 1,717-artifact sample on `emptytest` (deleted again): 18, 0. The 7 signed-in views in the Star Rail and ZZZ previews at 1280 and 375 px: 56, 0. Save as image checked in both themes. Rubric review in 2 rounds: `.mockups/**` left out of lint, a `softPityStart` helper with a test (no soft pity mark on Beginners' Wish), square dashed placeholders, docs brought up to date. The user checked every page on the test build and said they look good; the one bug they found there, a weapon's Traveler link opening the "You don't have Traveler" page when the export names the Traveler `TravelerCryo`, was fixed with `ownedCharacterKey` and checked on their account)
7. **Cleanup and release**
   - [x] No page uses the old look: a search for the old gradient and title-bar classes finds nothing (2026-11-28: no `from-indigo`, `to-purple` or old title bar anywhere in `src`, and no Tailwind hue class (indigo, gray, slate, emerald, amber, green, sky, violet, purple, red and the rest) left in any file; three stale code comments that said "indigo" now name the Codex colors. The only raw colors left are deliberate: the home hero's ivory text and gold wall borders over the night, and the dialog's black overlay)
   - [x] The user decides whether the account menu's "Game theme (preview)" stays in 1.3, is limited to development, or is removed (2026-11-28: **development only**. `GAME_THEME_PREVIEW` in `src/components/ThemeControls.tsx` hides the menu items in a production build, and the live site reads Codex even with a choice stored on the device)
   - [x] `docs/ARCHITECTURE.md`'s UI conventions, `CLAUDE.md`'s rules and `PRODUCT.md`'s brand commitments describe the new design; the UI style section here points to the design system (2026-11-28: UI conventions, accessibility, dark mode and the top bar's game theme rewritten for Codex, and the older indigo, grey and green descriptions of the roster, Artifacts and upload alert corrected; `CLAUDE.md` drops the old-look rules; `PRODUCT.md`'s brand commitment describes Codex and its capabilities list the 1.2 features, with 1.4 as what's planned; `DESIGN_SYSTEM.md` no longer says pages may still be on the old look)
   > Security audit run 4 (2026-11-28, quick and scoped to the 1.2.1 fixes and the 1.3 changes): no confirmed vulnerabilities, three leads that need console checks (recorded under Later), and hardening fixed at the user's choice: the delete route keeps its marker once the login is gone, the reset route answers the same when Firebase refuses to send, URL keys go through `safeDecode` and `ownEntry`, and `.vercelignore` / `.gitignore` now cover every `.env` file, `.claude/` and `.impeccable/`.
   - [x] The usual release steps from `docs/RELEASE.md`: security audit, "Version 1.3" on the About timeline, README version line, tests after the bump, the user's test build, then commit, tag, deploy, live checks and the GitHub release, each when the user says (2026-11-28: About step "Version 1.3, November 2026", README "**Version 1.3.0**", `npm version 1.3.0 --no-git-tag-version`; 198 unit tests, lint, type check and build pass; the user approved the test build; commit `40eccfb` tagged `v1.3.0` and pushed; `npx vercel --prod` Ready; live: `/`, `/about`, `/features`, `/login`, `/genshin/characters` and `/genshin/weapons/constructor` 200, `/dev/design` 404, the About page shows the 1.3 step, the wish page renders Codex with no console errors; GitHub release v1.3.0 published)

**Done when:** every page is on the new design in both themes, axe-core finds no violations on the main pages, and the user has approved the result on the test build.

## Version 1.3.1: security fixes

> **Done (2026-11-29, released as v1.3.1; planned 2026-11-28 on a `hotfix-1.3.1` branch from `main`).** The leads left by security audit run 4 (for 1.3), first planned as Phase 9 step 1. The user's rule (2026-11-28): **security work ships as a patch to the current version**, not inside a version with new features. The user and Claude went through the console checks together; App Check was built and then held (see Later); what's left is a per-route ceiling on the rate limiter's Firestore writes, the username create rule, and a recent sign-in before renaming.

### Steps, and what finished means for each

1. **Console checks and App Check**
   > From run 4 (moved from Later): three availability leads that need console checks before any code change. (1) The 100-a-day reset cap is one budget for everyone, so someone with a few self-made accounts can pause resets for the day, and Firebase's own `sendOobCode` may be callable directly with the public key: check App Check, email enumeration protection and the key's restrictions in the consoles. (2) The login and reset IP limits trust `x-real-ip` / `x-forwarded-for`, and Firebase sees every user as Vercel's IPs: check on a preview deployment that forged headers are replaced, and consider a per-account failed-login counter. (3) The rate limiter writes to Firestore on every allowed request, so a couple of IPs held at the login limit could use up the free plan's daily writes: check normal usage on the Firestore usage page and any Vercel firewall rule, and consider a global per-route ceiling before the Firestore call. Also from run 4, not done yet: the username create rule doesn't repeat `usernameProblem`'s `@` ban and 64-character cap, and renaming doesn't ask for a recent sign-in.
   - [x] The console checks written as a list for the user (what to open, what to look for, what a bad result means), and what each showed recorded here (2026-11-28, from the user's screenshots: **email enumeration protection is on**; **App Check is not set up**; the browser key is limited to five websites (`localhost:3000`, both Vercel sites, the `firebaseapp.com` and `web.app` hosts) and to a list of APIs that must include Identity Toolkit for login to work. A website limit only checks the `Referer` header, which a script can set to anything, so lead 1 stands: Firebase's own reset endpoint can be called directly, around the site's 100-a-day cap, and only App Check enforcement on Authentication closes that. **Firestore**, last 24 hours: 159 reads and 12 writes, far under the free plan's 50,000 and 20,000, so normal use leaves lots of room and lead 3 is only about abuse. **Vercel firewall** (Hobby): active, system DDoS mitigation denied 36 requests in a day, 0 custom rules, bot protection off)
   - [x] Lead 2 (forged IP headers) checked on a preview deployment of `phase-9` (2026-11-28, through `npx vercel curl`, which passes the preview's login wall): 12 login tries sent at once with no forged headers got 9 × 429 (the window still held earlier tries); after the window cleared, 12 at once, each with a different `x-real-ip` and `x-forwarded-for`, got 10 × 401 and 2 × 429, exactly the 10-a-minute limit for one IP. Vercel replaces the headers, so no fix is needed
   - [x] **App Check: held for later** (2026-11-28). Built and checked, then the user asked whether it was worth it now: the project is on Spark (hard caps, no bill possible), the accounts are dummies and nothing has been abused, while reCAPTCHA would load Google's script on every page and, once enforced, could lock out real visitors on VPNs or privacy browsers. The user chose to hold it until there are real users or abuse. The work is on the local branch `app-check` (commit `c625e08`, not pushed); details under [Later](#later)
   - [x] **A global ceiling per route** (the user's choice for lead 3, 2026-11-28; still wanted with App Check held): checked in memory before any Firestore call, to stop many IPs together from using up the free plan's writes; unit tests for the ceiling (2026-11-28: `ROUTE_CEILING_PER_HOUR` = 200 per route **per server instance**, about 4,800 tries a day per route per instance, so one or two warm instances stay under the 20,000 writes but many at once still could; the IP's window and the ceiling are both checked before either counts (`routeAllows`), so a burst from one IP inside a minute doesn't use the ceiling up, though a paced one can; the memory windows moved into `MemoryWindows` in `rateWindow.ts`; 4 new unit tests: keys apart, 300 IPs → 200 through and room again after an hour, one flooder leaves the ceiling for others, the key cap; after the review, 3 more: `allows` checks without counting, a visitor refused by a full ceiling keeps their budget, and a paced visitor from one IP fills the ceiling, the accepted trade-off. The user accepted that trade-off (2026-11-28): someone pacing tries can pause username login or resets on an instance for up to an hour, rather than use up the writes the whole site needs; the "too many" messages now say so: login "Too many login attempts right now. Try again later, or log in with your email.", reset "Too many tries right now. Please try again later."; Firebase's own per-account lock gets "Too many tries for this account. Wait a while, or reset your password.", since email login shares it. Round 2 of the review: the route check is now one pure function, `routeAllows` in `rateWindow.ts`, used by `isRateLimited` and the tests, with a test that a flood clearing the per-IP map doesn't clear the ceiling; 206 tests pass)
   - [x] The username create rule repeats `usernameProblem`'s `@` ban and 64-character cap, checked on the emulators by trying both with a raw Firestore write (2026-11-28: sign-up-shaped commits through the REST API as a new emulator user: a normal name 200, a name with `@` 403, 64 characters 200, 65 characters 403; after the review the rule uses `matches('[^@]*')`, and `a`, a line break, `@b` got 403, as did 64 emoji, so the rule is never looser than the form. Round 2 found the check script had percent-encoded the document IDs, which made those two results meaningless; with it fixed: 64 Japanese characters 200, 65 refused, 40 emoji (78 JavaScript units) refused, 31 emoji (60 units) 200, the line-break `@` still refused, so the rule's `size()` counts the same as JavaScript's `length`)
   - [x] Renaming asks for a recent sign-in, checked on the emulators with an old session (2026-11-28: the user picked **A, always ask** from `.mockups/rename-password.html`, a "Current password" field under the new name; the route refuses a sign-in older than 5 minutes. On the emulators: a token signed in 10 minutes ago got 401 with no verify error in the log (so the age check refused it), a fresh one 200 and the new claim exists; in headless Chrome on port 3100 a wrong password showed "That password isn't right.", the right one renamed, no sideways scroll at 1280 light and 375 dark, the only console error the expected 400 for the wrong password. The e2e rename spec now types the password and checks a wrong one (not run))
   - [x] `npm test`, lint, type check and build pass; reviewed against the rubric (2026-11-28: 206 unit tests, lint, `tsc` and `npm run build` pass. A fresh reviewer took 3 rounds. Round 1 found 9 issues: the ceiling's lockout trade-off (accepted by the user, with clearer messages), wrong write numbers in the docs, an `@` hidden after a line break, password-manager autofill on the new name, focus after errors, refused tries counted, the ceiling cleared with the per-IP map; all fixed. Round 2 found a broken check script (fixed and rerun), Firebase's account lock pointing people to email login (now its own message), the box's wording, and tests copying the logic (now the shared `routeAllows`). Round 3: no blocking bugs. Left as known: `autoComplete="off"` on the new name isn't checked in Chrome with a saved login)
2. **Release**
   - [x] Security audit run 5, scoped to 1.3.1 and run 4's leads (2026-11-29; report outside the repo in `~/security-audit-skill/gacha-savior-updated/run-5/`, both validators pass): 0 confirmed. The 1.3.1 changes hold up. Run 4's IP-header lead is resolved (the preview test). Still `needs_validation`: the per-instance ceiling multiplied by Vercel instances against the 20,000 writes a day (narrowed: about 9,600 a day per instance), and the shared reset-email budget plus direct Identity Toolkit calls (App Check held). Hardening notes: the username rule doesn't require a trimmed name; a site-wide bound such as a Vercel firewall rule; `clientIp` trusts headers off Vercel. Findings shown to the user before any fix. The user's choices (2026-11-29): **check Vercel first** for the write-quota lead (Observability > Functions, peak instances for `/api/auth/*`; 1-2 means ship as is, more means lower the ceiling); **keep the reset-email lead in Later** with App Check; **fix the trim note**: the rule now also requires `username == username.trim()`, checked on the emulators (a leading or trailing space 403, a space inside 200, all earlier cases unchanged)
   - [x] **The user checks Vercel's peak instance count for `/api/auth/*`**, and the lead is recorded as validated or the ceiling lowered (2026-11-29: Vercel's Observability > Functions on Hobby shows Fluid compute, 1 username-login invocation in 12 hours and 0.8% cold starts, but no instance count, so the lead can't be validated there. The user chose to lower `ROUTE_CEILING_PER_HOUR` from 200 to 80: about 3,840 limiter writes a day per instance for both routes, so five instances all day stay under 20,000; one IP pacing 10 a minute now fills the login ceiling in 8 minutes)
   - [x] The user's test build of 1.3.1 (2026-11-29: README "**Version 1.3.1**", `npm version 1.3.1 --no-git-tag-version`; after the bump 206 unit tests, lint, `tsc` and `npm run build` pass; the diff swept for emails, paths, keys and debug code; signed-out checks by Claude in a separate headless browser (pages 200, no sideways scroll, unknown username login 401, rename without sign-in 401); the user tried it on their own account and approved it)
   - [x] `firestore.rules` published to the live project (2026-11-29: the CLI login lacks permission on `gachasavior-f5987` (403 from Service Usage), so the user pasted the file into Firebase console > Firestore > Rules and published it)
   - [x] The usual release steps from `docs/RELEASE.md` for a patch: security audit (scoped to this change), README version line, `npm version 1.3.1`, tests after the bump, the user's test build, then commit, tag, deploy, live checks and the GitHub release, each when the user said; then `phase-9` moved onto it (2026-11-29: commits `27d4fd2` (Phase 9 plan) and `ae9b82f` fast-forwarded into `main`, tag `v1.3.1` pushed; `npx vercel --prod` READY and aliased; live: `/`, `/login`, `/forgot-password`, `/create-account`, `/profile`, `/about`, `/genshin/characters` and `/genshin/weapons/constructor` 200, `/dev/design` 404, an unknown username login 401 and a rename without sign-in 401 with their usual messages; GitHub release "Gacha Savior Updated 1.3.1" published; `hotfix-1.3.1` deleted and `phase-9` moved to `ae9b82f`)

## Phase 9: Version 1.4: features

> **Planned 2026-11-28; in progress on the `phase-9` branch** (so `main` keeps matching the live 1.3.0 and a hotfix can go straight on it; merged by rebase when 1.4 ships). The four features first meant for 1.3, plus what the user added while planning: the year in review's four image shapes for the build card, a Materials tab (added mid-planning) and something in the empty sides on wide screens. The leads from security audit run 4 were planned as step 1, then moved to [version 1.3.1](#version-131-security-fixes) on 2026-11-28: the user wants security work shipped as a patch to the current version, not held for one with new features. Every UI step starts with a mockup in `.mockups/` that the user approves.

### What the user decided (2026-11-28)

- **Daily-reset countdown** beside today's farming list's heading, using the clock the list already uses (`farmingDay`: the wish history's server offset, else local time). No resin timers.
- **Spreadsheet export** as one `.xlsx` with three sheets: characters, weapons, artifacts. No materials sheet.
- **Materials tab**: a new tab in the Genshin section showing every material in the upload, grouped by type like the game's bag, with a search box and paged lists. Each item shows its icon, name and count, who uses it (your characters and weapons that need it, linked) and, for talent books and weapon materials, its domain and weekdays.
- **Collection progress** as its own page under Characters, beside the roster: bars by element, region and rarity, then milestones; each opens the roster filtered to it.
- **Account timeline** as its own Timeline tab. Each upload saves a small summary point: counts (characters, 5★ characters, weapons, artifacts), Total CV, and levels (characters at 90, average level, constellations total). Accounts from before 1.4 get one point seeded from their current data, dated to that upload. The wish history's 5★ pulls show as small diamonds on the time axis, with portrait and date on hover or focus. **Delete upload** clears the timeline too, and its confirm dialog says so; deleting the account removes it.
- **Build card shapes**: the character page's build card and the overview's featured card get the year in review's four shapes (Vertical 9:16, Square 1:1, Tablet 4:3, Horizontal 16:9), with the same `Segmented` switch, the same screen-following default and the same file naming.
- **Wide-screen sides**: what fills the plain parchment beside the 1,180 px column on desktop and tablet is decided with a mockup.

### Steps, and what finished means for each

1. **Daily-reset countdown**
   - [x] A mockup of the farming list heading with the countdown, approved by the user (`.mockups/reset-countdown.html`, 768 combinations checked with no overflow or broken images on 2026-11-29; the user picked **A**, a chip with a clock icon on the right of the heading (under "Open the planner" on the overview card, gold in the last hour), the subtitle keeping when the reset is, and words **1**, "Resets in 3h 12m"; approved by the user the same day)
   - [x] "Resets in 3h 12m" beside the heading, from the same clock as `farmingDay`, updating at least once a minute and rolling the list over at reset without a reload; screen readers get it without a ticking announcement (2026-11-29 on the emulators: the chip read "Resets in 20h 50m", the same as the time to 4 AM UTC+8 worked out separately; with the page's clock moved to 03:58:30 server time it went "1m" → "under a minute" at 03:59:00 (gold) → "23h 59m" and "Today's farming: Tuesday" with Tuesday's domains at 04:00:00, no reload; the clock ticks at the start of each minute and on returning to a hidden tab; the chip is plain text with no live region. After trying the test build on 2026-11-29 the user (West Coast, America server) asked for the reset in their own time: the subtitle now says "Resets at 1 AM your time (4 AM server time)" from the browser's time zone, with no setting The fresh review also found local time 1 hour off on the days the clocks change, an older bug in `farmingDay`; fixed)
   - [x] Unit tests for the time left at a few moments on each server offset and with none (`farming.test.ts`: UTC+8, −5 and +1, local time, at the reset, under a minute, past the end, and New York's 2026 clock changes; 208 tests pass)
   - [x] Checked on the emulators in both themes at 375, 768 and 1280 px, with no console errors (2026-11-29, `copytest`, Planner tab and overview: no sideways scroll at any of the 12, chip beside the heading at 768 and 1280, wrapped under it at 375 with the overview's link and chip left-aligned at 33 px; no console errors. Fresh review: 2 rounds, passing)
2. **Spreadsheet export**
   - [x] A mockup of where the Download spreadsheet control sits, approved by the user (`.mockups/spreadsheet-export.html`, 1,728 combinations checked with no overflow on 2026-11-29; the user picked **A**, a "Download spreadsheet" outline button beside "Upload new export" on the overview; **1**, a dialog first like the wish download (rows per sheet, which upload, file name `gacha-savior-genshin-YYYY-MM-DD.xlsx`); columns **2**, adding rarity and element (characters), rarity and type (weapons), rarity and level (artifacts); substats **2**, a column per substat; on phones the two buttons share a row in equal halves, the download one labelled "Spreadsheet" (accessible name "Download spreadsheet"), as the user asked. Approved by the user the same day. After trying the test build the user asked for a sample of the file in the dialog and picked preview **A**: a tab per sheet with its first three rows from their own upload, drawn like a spreadsheet (white grid, row numbers, in both themes), scrolling sideways, the dialog widened to 640 px. `src/lib/xlsx.ts` only reads, so this step adds a writer, still with no library)
   - [x] One `.xlsx` with three sheets, built with `src/lib/xlsx.ts`: **Characters** (level, ascension, constellation, talents, weapon, artifact sets, Total CV, notes, tags), **Weapons** (level, refinement, holder, spare copies), **Artifacts** (set, slot, main stat, substats, CV, holder, Cleanup and Keep marks), all with readable names, never GOOD keys (2026-11-29: `writeXlsx` added to `src/lib/xlsx.ts`, rows from `src/lib/genshin/spreadsheet.ts`, with the picked extra columns and a column per substat; names come from the site's helpers; a scan of the emulator download found no GOOD keys)
   - [x] Unit tests for the rows built from the sample data; the file opened in a spreadsheet app (or read back with the xlsx reader) with the right row counts (`spreadsheet.test.ts`, 8 tests, and 4 new in `xlsx.test.ts`; 221 pass. The test export written and read back: 125, 348 and 734 rows with headers; the same file checked with Python's `zipfile.testzip` (no CRC errors) and ElementTree (all 8 parts well-formed, headers frozen, a note starting "=" stays text). **Opening it in Excel, Google Sheets or LibreOffice is left to the user's test build**)
   - [x] Checked on the emulators with the test account, no console errors (2026-11-29, `copytest` on the emulator build at port 3100: the dialog listed 124, 347 and 733 rows and the file name; Download saved `gacha-savior-genshin-2026-11-29.xlsx`, 72.7 KB, closed the dialog and put focus back on the button; unzipped in the page with correct CRCs; light and dark at 375, 768 and 1280 px and 320 px (buttons stack) with no sideways scroll or console errors. Fresh review: 2 rounds, passing)
3. **Materials tab**
   - [x] A mockup of the tab (groups, an item with its users and farm days, search, phone layout), approved by the user (`.mockups/materials-tab.html`, from the Inventory Kamera sample's materials, 1,728 combinations checked with no sideways scroll or broken images on 2026-11-29; the user picked **A**, a grid of icon tiles with counts like the game's bag, the pressed one opening its details in a strip under its row, 24 per group then "Show more"; groups as **chips**, one group at a time, with a search looking through all of them; who uses it **1**, every owned character and weapon whose ascension or talents use it; and **X**, the items that aren't in the game data (quest items, books, Spincrystals) as an "Other items" group at the end. Ten groups in the bag's order: EXP and Mora, Talent books, Weapon materials, Ascension gems, Boss drops, Enemy drops, Local specialties, Cooking and forging, Food and potions, Other items)
   - [x] Every material in the upload shown with its icon, readable name and count, grouped by type, paged within each group; icons fetched for the ones that lack one (`npm run icons:materials` extended, credited) (2026-11-29: `materialBag.json` from `npm run data:genshin` gives 1,319 materials and dishes a group from genshin-db's item type; `npm run icons:materials` now also covers them, 753 new icons (1,274 in all), and lists the 47 with no icon anywhere in `materialIconGaps.json`, which show a letter; README credit widened. On the emulators with the Inventory Kamera sample: 1,346 kinds of item in ten groups, 24 tiles then Show more, every group paged to the end with no broken image)
   - [x] Each item lists your characters and weapons that need it (from the planner's cost data, linked to their pages), and talent books and weapon materials show their domain and weekdays (option 1: everyone whose ascension or talents use it. Guide to Freedom: Forsaken Rift, Mondstadt, Mon / Thu / Sun, Aloy, Amber, Barbara, Diona, Sucrose and Tartaglia linked; Tile of Decarabian's Tower: Cecilia Garden, 15 weapons linked with Show all 15; the EXP books, ore and Mora say what they level)
   - [x] Search by name works; a material with no users or days says so plainly ("guide freedom" gives 1 match across groups, "zzzz" says no materials match with Clear search; Apple says "None of your characters or weapons use this." and talent or weapon items outside a domain say "Not from a domain.")
   - [x] Unit tests for the grouping and the "who uses it" lookup; checked on the emulators in both themes at 375, 768 and 1280 px; axe-core clean; the tab added to the section bar, quick search and `docs/ARCHITECTURE.md` (`materialBag.test.ts`, 8 tests, 229 pass. 2026-11-29 on the emulator build (port 3200, account `bagtest` with the Inventory Kamera sample): light and dark at 375, 768, 1,024 and 1,280 px with no sideways scroll and no axe-core violations (WCAG 2.1 AA and best practice) with a detail open; 4, 7, 9 and 11 columns, the detail under the right row; Escape closes it with focus back on the tile. "Materials" sits between Artifacts and Wishes in the section bar; with seven links the game's name was cut at 1,280 px, so the bar's left column now never shrinks below its content (links 9 px right of center). Quick search's material panel has "Show in Materials", which opened Philosophies of Light's group with it open and in view. New e2e spec `materials.spec.ts` and route entries, not run. Fresh review: 1 round, every rubric line passing; its two fixes made: Escape now also closes the details from the tile itself, and the group chips are a `group`, not a `nav`. Left as is: a material newer than genshin-db's material list lands in Other items until the next `npm run data:genshin`. After trying the test build the user asked for Talent books, and then Weapon materials too, to be organized by region instead of paged: each region is a heading with its domain ("Liyue · Taishan Mansion") over its own grid, every item shown, "Not from a domain" last; checked on the emulators in both themes at 375, 768 and 1,280 px with no sideways scroll or axe-core violations, 62 and 69 tiles, the details opening under the right region's row. The user also asked for "Show all N" beside "Show 24 more", shown when more than one page is left: Enemy drops went from 48 to all 130 tiles with both buttons gone)
4. **Collection progress**
   - [ ] A mockup of the page (bars by element, region and rarity; milestones), approved by the user
   - [ ] The page under Characters with percent owned by element, region and rarity, counting the playable roster (coming-soon characters left out, the Traveler counted once)
   - [ ] Milestones (for example "every Mondstadt character", "all 4★s at C6") shown done or with what's missing, and each bar or milestone opens the roster filtered to it
   - [ ] Unit tests for the percentages and milestones; checked on the emulators in both themes at three widths; axe-core clean; signed-out view shows the sample
5. **Account timeline**
   - [ ] A mockup of the Timeline tab (chart, the numbers it can switch between, 5★ marks, phone layout), approved by the user
   - [ ] Each upload saves a summary point (counts, Total CV, levels) under the user's Genshin data, covered by the Firestore rules; an account with no points gets one seeded from its current data, dated to that upload, once
   - [ ] The chart shows the points over time with 5★ pulls from the wish history as diamonds, each with portrait and date on hover or focus; keyboard and screen readers get the same numbers as text
   - [ ] Delete upload clears the points and its confirm dialog says so; deleting the account removes them (checked on the emulators by reading the documents back)
   - [ ] Unit tests for the summary and seeding; checked on the emulators with two uploads in both themes at three widths; axe-core clean
6. **Build card shapes**
   - [ ] A mockup of the build card in each of the four shapes, approved by the user
   - [ ] The character page's card and the overview's featured card offer Vertical, Square, Tablet and Horizontal with the same switch and screen-following default as the year in review, saving `gacha-savior-{character}-build-{9x16|1x1|4x3|16x9}.png` (exact name decided in the mockup)
   - [ ] Each shape's saved picture opened and checked: nothing cut off or overflowing, with a long name and a full set of artifacts
   - [ ] Checked on the emulators in both themes, no console errors
7. **Wide-screen sides**
   - [ ] A mockup with several options for the empty sides on desktop and tablet, the user's pick recorded here
   - [ ] Built as picked, with nothing changed at phone width and no sideways scroll at 1,024, 1,280 and 1,920 px; honours reduced motion if it moves
8. **Release**
   - [ ] The usual release steps from `docs/RELEASE.md`: security audit, "Version 1.4" on the About timeline, README version line, tests after the bump, the user's test build, then merge to `main`, tag, deploy, live checks and the GitHub release, each when the user says

**Done when:** every step above is ticked and the user has approved 1.4 on the test build.

---

## Later

Ideas that came up but aren't scheduled yet:

- **More unit tests.** `parseGood`, CV scoring, the stat helpers and Phase 5's wish logic (UIGF and paimon.moe reading, merging, pity, storage chunks) are covered by `npm test`. Other pure helpers could follow. These are the parts where a silent bug gives users wrong numbers.
- **Per-character artifact scoring**: weighting substats by what each character wants, shown next to CV.
- **Honkai: Star Rail and Zenless Zone Zero**, using the `games/{gameId}` structure from Phase 1.
- **Public profiles**: a shareable read-only page for a user's showcase.
- **Security audit run 4 leads**: moved to [Phase 9](#phase-9-version-14-features) step 1 (2026-11-28).
- **Firebase App Check** (held 2026-11-28, see [version 1.3.1](#version-131-security-fixes)): ready on the local branch `app-check` (commit `c625e08`): Fraud Defense (reCAPTCHA Enterprise) score-based key "Gacha Savior web" in Google Cloud (domain `gacha-savior-updated.vercel.app`), registered in Firebase App Check with a 1-hour token, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` already in Vercel (Production and Preview, Config) and `.env.local`; the debug provider on localhost; the login and reset routes pass the token on; the badge hidden with Google's notice in the footer (option A from `.mockups/recaptcha-footer.html`). It would also close the direct-call half of the reset-email lead from audit runs 3-5 (`reset-password/per-account-cap-does-not-bound-project-email-quota`, kept here by the user's choice on 2026-11-29: anyone can drain the 100-a-day reset budget, or call Firebase's reset endpoint directly with the public key). Turn it on when the site has real users or sees abuse: rebase the branch, register the debug token, ship, watch the metrics for a few days, then enforce for Authentication and Firestore.
- **Rest of the run 3 hardening notes:** a full Content-Security-Policy, and the timing difference between known and unknown accounts on the signed-out routes (a fix: answer at once and send in the background with `waitUntil`, or pad every reply to a fixed time). Also from the 1.2.1 commit review: a stricter per-IP daily limit (or App Check) before a reset counts against the 100-a-day cap, so one person with a few IPs can't pause resets for everyone. Details in the run 3 report outside the repo (`~/security-audit-skill/gacha-savior-updated/run-3/REPORT.md`), since the repo is public. The rest is in [version 1.2.1](#version-121-security-fixes).

Kept for a later release from the 1.2 ideas list (2026-11-15):

- **Pull savings planner**: from your Primogems, fates, pity and guarantee, plus chosen income, estimate how many wishes you'll have by a date. Close to calculator ground, so it needs a decision against PRODUCT.md first.
- **Imaginarium Theater roster check**: which of your built characters fit this season's elements. The season data would be hand-written each time.
- **Installable app (PWA)**: add to home screen, with the last-loaded data readable offline.
- **Banner timeline with your pulls on it** (paimon.moe has a timeline): past banners with your pulls marked. Needs a banner list as a data source.
- **Achievement checklist** (paimon.moe): ticked by hand, since GOOD exports have no achievements. Big; a maybe.
- **Showcase import by UID** (Enka.Network style): would read the public in-game showcase through a server route, which goes against PRODUCT.md's "the site doesn't connect to game accounts". Only if that rule changes.

## Open questions

1. **Tracking project progress.** Should these phases become GitHub issues once the new repo exists, or stay in this document?
