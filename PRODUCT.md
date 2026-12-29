# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Invested gacha players who already take their accounts seriously and are willing to run a scanner to export them. They want to see and check their whole account in one place: which characters they own, what each one is wearing, and how far each is built. Genshin Impact is the only supported game today.

## Product Purpose

Gacha Savior is a website where players upload an export of their account, then browse and organize it. It started from the creator's own wish, as someone who plays many gacha games, for an easy way to organize and display account information such as characters, weapons, talent levels and artifacts. It began as the creator's Computer Science capstone project at CSUF and is now a personal project the creator continues with Claude Code and Google Gemini.

Success has no fixed deadline or user target. The project grows as time allows.

## Positioning

One tidy home for your account: your roster, gear and builds organized and easy to browse, and saved to your account so they're there on any device. It is not a theorycrafting tool or a damage calculator, which is the ground neighbors like Genshin Optimizer cover.

## Operating Context

- Players make the export outside the site, with Inventory Kamera or Irminsul running alongside Genshin, which saves a GOOD format `.json` file.
- They upload that file on the Genshin overview and upload again when they want the site to catch up. Between uploads the data doesn't change.
- The project's own Inventory Kamera fork can also save the day each character was got (from the game's Character Archive) and the Wish screen's counts (Primogems, fates, Starglitter and Stardust) in files of their own, which the Timeline and Pull savings read.
- Wish history comes from UIGF or paimon.moe exports the player imports on the Wishes tab.
- Inventories can be large: a sample export holds 1,717 artifacts.
- A player can publish their showcase at `/u/{username}`, off until they switch it on, and share the link. Visitors can only look.
- The site can be installed as an app. Pages already opened work with no connection, showing the last-loaded data, read-only.
- Signed-out visitors can look around: the home page has a sample account, and the Genshin pages show their signed-out versions.

## Capabilities and Constraints

**Today:** accounts with email or username login; upload and storage of GOOD exports; a "Your games" hub; and a Genshin section with an overview, team showcases and a featured build card, a filterable character roster, character and weapon pages, artifacts with Crit Value, a list of what changed since the last upload, a material planner with today's farming list, a Materials tab with Local specialties grouped by region, crafting hints in the planner and Materials tab (what can be crafted from lower tiers, with nothing counted twice), a private My teams tab (4-character teams and 2-team Abyss / 3-team Stygian lineups with repeat and read-only gear-readiness checks, plus KQM team suggestions), an Endgame modes tab (the current Spiral Abyss, Imaginarium Theater and Stygian Onslaught, from hand-written files, against the characters the player has ready, with owned-only KQM team suggestions, flex swaps, per-floor/boss picks with repeat checks on Abyss and Stygian, and a one-line cast-readiness note on Theater), an artifact cleanup view, notes, tags and favorites on characters, spare weapon copies, a quick search, coming-soon characters, splash art, a wish history tracker with a year in review, a banner history with the player's own pulls on each banner, and a pull savings view that counts the wishes a player will have by a chosen day (from typed numbers or an Inventory Kamera counts file) and whether they reach hard pity and a sure featured 5★. New players get a three-step Quick guide (with replay links on the account menu, empty upload box and Features) plus optional three-step Page guides on Wishes, Planner, Artifacts, Teams and Endgame. Players can switch on a public profile that shows only their showcase, install the site as an app, and read saved pages offline. Character pages score each piece's substats for that character, from hand-written weights. Public pages include Privacy and Terms pages, a shared Codex link-preview image, `robots.txt` and a sitemap. Light, dark and system themes, in the Codex look since version 1.3.

**Planned, in `docs/DESIGN.md`:** version 1.9.0 ("The Squads Update", Phase 14; Firebase ownership transfer, Firebase 13 upgrade, curated KQM archetypes, the private My teams tab, and Endgame / My teams KQM suggestions are built on `phase-14`, with version `1.9.0` release prep next). Saved gear loadouts and other later ideas stay under "Later". Honkai: Star Rail and Zenless Zone Zero are planned and appear as "Coming soon". The Genshin work comes first.

**Out of scope for now:** full final stats or damage calculation, pulling wish history straight from the game, odds or multi-banner planning in the pull savings view, Imaginarium Theater team suggestions, a public list or search of profiles, and editing offline.

**Constraints:**

- The Firebase project is on the free Spark plan, so usage has to stay within its limits.
- Data comes from uploaded files. The site doesn't connect to game accounts.
- Game data is a snapshot from `genshin-db`, updated by hand after a game patch. Playstyle roles, reactions, each character's substat weights (from KQM's quick guides), and curated Endgame team archetypes (from KQM's quick guides) are hand-written and need the user's input for new characters. The banner list is hand-kept too and gets each new phase's banners after a patch, and so are the Spiral Abyss cycles, Imaginarium Theater seasons and Stygian Onslaught seasons, one file each, checked by the user.

**Terms:** "Dashboard" means the "Your games" hub only, and `/genshin` is the "Genshin overview". Say "owned", not "obtained". "Log in" and "Log out" are two words for the action.

**Undecided:** when the planned games will arrive.

## Brand Commitments

- The name is Gacha Savior, with the "GS" monogram as its logo and favicon.
- The look is **Codex** (version 1.3, `docs/DESIGN_SYSTEM.md`): the account kept like a record book from the game's world, with ivory parchment and brown ink in light mode, a warm night in dark mode, gold rules and small diamonds as the only ornament, Cinzel headings and Nunito Sans text. It replaced the old indigo look, which read as generic and not game-like. New work uses its tokens, and any other redesign needs the user's approval first. Star Rail and ZZZ may later get their own themes on top of it.
- Gacha Savior is an unofficial fan project, not affiliated with or endorsed by HoYoverse. Game artwork, names and text belong to HoYoverse and are credited in `README.md`.
- Copy is plain and direct, in short sentences that sound like a person wrote them, in sentence case with American spelling. Error messages say what failed and what to do next, and technical details stay out of the page.

## Evidence on Hand

- Sample exports from both supported tools, in `public/sample-data/inventory-kamera/`.
- A made-up sample account that drives the home page demo, in `src/lib/genshin/sampleData.ts`.
- The creator's own story, on the About page.

There are no testimonials, user counts, press or endorsements. Don't invent any.

## Product Principles

1. **Organize before analyzing.** The first job is making the account easy to see and browse. Analysis should answer a player's question, not turn the site into a calculator.
2. **Respect the player's existing knowledge.** Users are invested players, so use in-game names and terms, and never show raw export keys.
3. **Be honest about what's real.** Planned games and features look planned, sample data is labeled as sample data, and hand-written picks are never presented as game data.
4. **Stay light to run.** The site needs no server work beyond username login, and it stays on the free plan.

## Accessibility & Inclusion

WCAG 2.1 AA is the standard, in both light and dark mode. Pages are checked with axe-core, and the rules are in `docs/ARCHITECTURE.md` under UI conventions.
