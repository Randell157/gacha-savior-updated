# Gacha Savior Updated

**Version 1.9.0, The Squads Update** · [Live site](https://gacha-savior-updated.vercel.app/)

> **AI disclosure:** this project's work since the capstone was written with AI coding tools, mostly [Claude Code](https://claude.com/claude-code), partly Google Gemini. See [AI-assisted development](#ai-assisted-development).

This is a personal project! Gacha Savior started as my Computer Science capstone, and I wanted to keep building on it, so I picked it back up with help from Claude Code and Google Gemini.

Gacha Savior is a website for tracking and organizing your gacha game accounts. It supports Genshin Impact so far, with more games to come!

Upload your account to browse your characters, weapons, artifacts and materials, plan what to farm, keep your wish history, check Endgame modes, and share a public profile. You can also install it as an app and view your account offline.

## Development

Needs Node 24.12 or later.

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Firebase values. The same variables need to be set in Vercel.
3. Start the dev server: `npm run dev`, then open http://localhost:3000

Other commands: `npm run build`, `npm run lint`, `npm test` (unit tests). To try sign-in and saving without a real Firebase project, run `npm run emulators`, then `npm run dev:emu` in a second terminal. The emulators need Java 25 or later.

To use the site, export your Genshin account as a GOOD-format JSON file with [Inventory Kamera](https://github.com/Randell157/Inventory_Kamera_Fork/releases/latest) or [Irminsul](https://github.com/konkers/irminsul), then upload it on the Genshin overview. Sample exports are in `public/sample-data/inventory-kamera/`.

Built with Next.js, React, TypeScript, Tailwind CSS and Firebase (Auth + Firestore). See `docs/DESIGN.md` for the roadmap.

## AI-assisted development

All the work since I picked the project back up after the capstone, starting with the groundwork for version 1.0, was done with AI coding tools. Most of the code, tests and documentation was written with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool, using the Claude Opus 5.5 and 5.6 and Sonnet 5.6 models. Google Gemini models, in Antigravity, wrote some of the later changes. Claude and Gemini models also helped review the work. I directed the work, chose the designs from mockups, and checked each change on a local test build before it was committed and deployed. Commits written with Claude Code carry a `Co-Authored-By: Claude` line.

The original capstone code, from before the project moved to Claude Code, is not covered by this note.

## Credits

Gacha Savior is an unofficial fan project. It is not affiliated with or endorsed by HoYoverse.

### Game content

- **Genshin Impact, Honkai: Star Rail and Zenless Zone Zero** are trademarks of HoYoverse (COGNOSPHERE PTE. LTD. / miHoYo). All characters, names, artwork and in-game text belong to HoYoverse.
- **Character portraits** come from the [Genshin Impact Wiki character gallery](https://genshin-impact.fandom.com/wiki/Character/Gallery) on Fandom, for Vodyanitsa from [HoYoWiki](https://wiki.hoyolab.com/) via the link in genshin-db, and for Vesna, Mitya and Valeriy from [Enka.Network](https://enka.network/). Portraits of Anastasya and Danica come from [HoYoWiki](https://wiki.hoyolab.com/). The artwork itself is HoYoverse's.
- **Character splash art** (`public/character-splash/`) is HoYoverse's, downloaded from each character's gallery on [HoYoWiki](https://wiki.hoyolab.com/) with `npm run images:splash`, which scales it down with sharp.
- **Character and weapon EXP per level** (`src/lib/genshin/materialPlanner.ts`) are the game's own numbers as written out in [Snap.Hutao](https://github.com/wangdage12/Snap.Hutao) by DGP Studio (MIT License).
- **Weapon and artifact icons** (`public/weapon-icons/`, `public/artifact-icons/`) are HoYoverse's, downloaded from [HoYoLAB](https://www.hoyolab.com/) via the links in genshin-db, and from [Enka.Network](https://enka.network/) for the few HoYoLAB no longer serves, with `npm run icons:weapons` and `npm run icons:artifacts`.
- **Material and dish icons** (`public/material-icons/`, for the planner and the Materials tab) are HoYoverse's, downloaded with `npm run icons:materials` from [Enka.Network](https://enka.network/) and, for the ones it doesn't have, [Project Amber](https://gi.yatta.moe/), using the icon names and item IDs in genshin-db.
- **Enemy icons** (`public/enemy-icons/`, for the Endgame tab) are HoYoverse's, downloaded with `npm run icons:enemies` from [Project Amber](https://gi.yatta.moe/) and, for the ones it doesn't have, [Enka.Network](https://enka.network/), using the icon names in genshin-db and, for enemies genshin-db doesn't have yet, Project Amber's monster list. When neither has an icon, the script takes the [Genshin Impact Wiki](https://genshin-impact.fandom.com/)'s on Fandom, as for the Battle-Hardened Prism Slime ([Prism Slime](https://genshin-impact.fandom.com/wiki/Prism_Slime)).
- **The 5★ odds model** behind the year in review's luck line (`src/lib/genshin/yearInReview.ts`: 0.6% a wish until wish 73, then 6% more each wish, certain by 90) is the `PITY_5STAR` table of [GGanalysis](https://github.com/OneBST/GGanalysis) by OneBST (一棵平衡树) (MIT License). The rise from wish 74 is measured by the community; HoYoverse publishes only the base rate and the 90-wish guarantee.
- **The banner list** (`src/data/genshin/banners.json`: each Character Event, Weapon Event and Chronicled banner's dates and featured 5★ and 4★ items, from 1.0 to 7.3) was built from the banner list in [paimon.moe](https://github.com/MadeBaruna/paimon-moe) by Made Baruna (MIT License, copyright 2021 Made Baruna), checked phase by phase against [Game8's banner history](https://game8.co/games/Genshin-Impact/archives/603811), with disagreements settled by the banner pages of the [Genshin Impact Wiki](https://genshin-impact.fandom.com/) on Fandom, which link HoYoverse's own notices. Only facts (dates and names) were taken from Game8 and the wiki, none of their text or images. The banners themselves are HoYoverse's.
- **Spiral Abyss cycles, Imaginarium Theater seasons, and Stygian Onslaught seasons** (`src/data/genshin/abyss/`, `theater/`, and `stygian/`: dates, Floor 11 and 12 enemies, Ley Line Disorders and blessing, each Theater season's elements, opening characters, special guests, enemies and modes, and each Stygian season's bosses, mechanics, difficulty levels and rules) are written by hand from the [Genshin Impact Wiki](https://genshin-impact.fandom.com/wiki/Spiral_Abyss/Floors) on Fandom ([Imaginarium Theater seasons](https://genshin-impact.fandom.com/wiki/Imaginarium_Theater/Seasons), [Stygian Onslaught cycles](https://genshin-impact.fandom.com/wiki/Stygian_Onslaught/Cycles)). Only facts were taken, in the site's own words, none of the wiki's text or images. The elements suggested for each Abyss half and Stygian boss are the site's own picks. The modes themselves are HoYoverse's.
- **Game app icons** (`public/genshinappicon.png`, `starrailappicon.png`, `zzzappicon.png`) were cropped from the games' App Store listings. They are HoYoverse's.
- **Artifact set names, bonuses and release versions** come from [genshin-db](https://github.com/theBowja/genshin-db) by theBowja (MIT License), extracted with `npm run data:genshin`. Character rarities, titles, descriptions, birthdays, base stats, talent and constellation names and text, and other details, and weapon names, rarities, passives, descriptions and stat growth come from it too, as do the item IDs used to read wish history, the ascension and talent material costs the material planner counts, and the item types and bag order the Materials tab groups by. When genshin-db is behind a patch, `scripts/build-agd-patch.mjs` can read the new items from the game's own data tables in [AnimeGameData2](https://gitlab.com/Dimbreath/AnimeGameData2) by Dimbreath (no license; used with credit to Dimbreath, as its author allows). The site uses none of that data today. The playstyle roles on character pages are the site's own picks, not game data. So are the reactions on character pages, the artifact substat weights behind the per-character score, and the curated team archetypes for My teams and Endgame (`src/data/genshin/teams.json`), written in the site's own words from the character quick guides and infographics on [KQM (KeqingMains)](https://keqingmains.com/) (the weights follow each guide's substat priority). The underlying game text belongs to HoYoverse.

### Account exports

- Uploads use the **GOOD** (Genshin Open Object Description) format created by the [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) project.
- Wish history imports use the [UIGF](https://uigf.org/) (Uniformed Interchangeable GachaLog Format) standard by UIGF-org (MIT License). The site also reads the Excel wish history export of [paimon.moe](https://paimon.moe/) by MadeBaruna ([source](https://github.com/MadeBaruna/paimon-moe), MIT License). The wish exports in `public/sample-data/test-account/` are made up, written by `npm run data:test-wishes`.
- Exports come from Inventory Kamera or Irminsul. Inventory Kamera was made by Andrewthe13th and contributors ([original repo](https://github.com/Andrewthe13th/Inventory_Kamera), MIT License); the original is no longer updated, so the site now points to [Randell157/Inventory_Kamera_Fork](https://github.com/Randell157/Inventory_Kamera_Fork) (MIT License), this project's own maintained fork. Its 1.5 releases support the current game and write GOOD version 3, and from 1.8.0 it can read the day each character was got from the game's Character Archive (an `obtained` field on each character, or a separate `genshinData_obtained_*.json` file), which the site reads for owned dates. From 1.9.0 it can also write the Wish screen's counts (Primogems, Intertwined and Acquaint Fates, Masterless Starglitter and Stardust) to a `genshinData_currency_*.json` file, which Pull savings can fill its numbers from. That fork is based on taiwenlee's fork version 1.4.5 ([repo](https://github.com/taiwenlee/Inventory_Kamera), MIT License) and adapts the Cryo Traveler and material-count fixes from dmitry-shishkin's fork version 1.4.11 ([repo](https://github.com/dmitry-shishkin/Inventory_Kamera), MIT License). The sample exports in `public/sample-data/` were made with these tools (the 2024 Inventory Kamera sample with the original, version 1.3.16).
- [Irminsul](https://github.com/konkers/irminsul) by konkers (MIT License), a data exporter for Genshin Impact, is the other tool the site's upload instructions name; it writes GOOD files too.

### Libraries and tools

- [Next.js](https://nextjs.org/) (with [eslint-config-next](https://nextjs.org/docs/app/api-reference/config/eslint)) by Vercel, [React](https://react.dev/) (with [server-only](https://reactjs.org/)) by Meta, and [Tailwind CSS](https://tailwindcss.com/) by Tailwind Labs: MIT
- [TypeScript](https://www.typescriptlang.org/) by Microsoft Corp.: Apache-2.0
- [PostCSS](https://postcss.org/) by Andrey Sitnik: MIT
- [shadcn/ui](https://ui.shadcn.com/) components (MIT), built on [Radix UI](https://www.radix-ui.com/) (MIT), [class-variance-authority](https://cva.style/) (Apache-2.0), [clsx](https://github.com/lukeed/clsx) by Luke Edwards (MIT), [tailwind-merge](https://github.com/dcastil/tailwind-merge) by Dany Castillo (MIT) and [tailwindcss-animate](https://github.com/jamiebuilds/tailwindcss-animate) by Jamie Kyle (MIT)
- [Lucide](https://lucide.dev/) icons: ISC
- The GitHub, LinkedIn, X and YouTube logos on the About and Contact pages are trademarks of their owners. The GitHub, LinkedIn and YouTube ones are Lucide icons; the X one is a copy of X's own logo, since Lucide only has the old Twitter bird.
- [next-themes](https://github.com/pacocoursey/next-themes) for dark mode: MIT
- [cmdk](https://github.com/pacocoursey/cmdk) by Paco Coursey, for the quick search (Ctrl+K), through shadcn/ui's Command component: MIT
- [html-to-image](https://github.com/bubkoo/html-to-image) by bubkoo, for saving a build card as a PNG: MIT
- [Firebase](https://firebase.google.com/) client and Admin SDKs (Apache-2.0) and [firebase-tools](https://github.com/firebase/firebase-tools) by Firebase for the local emulators (MIT)
- [Cinzel](https://fonts.google.com/specimen/Cinzel) typeface by Natanael Gama, for headings, served from the site through Google Fonts and `next/font`: SIL Open Font License 1.1
- [Marcellus](https://fonts.google.com/specimen/Marcellus) typeface by Brian J. Bonislawsky (Astigmatic), for the Star Rail theme's headings, served the same way: SIL Open Font License 1.1
- [Oswald](https://fonts.google.com/specimen/Oswald) typeface by Vernon Adams, Kalapi Gajjar and Cyreal, for the ZZZ theme's headings, served the same way: SIL Open Font License 1.1
- [Nunito Sans](https://fonts.google.com/specimen/Nunito+Sans) typeface by Vernon Adams, Jacques Le Bailly, Manvel Shmavonyan and Alexei Vanyashin, for text, served the same way: SIL Open Font License 1.1
- [sharp](https://sharp.pixelplumbing.com/) by Lovell Fuller (Apache-2.0), used to crop the game icons, resize the weapon, artifact and enemy icons, and render the app icons (`scripts/build-app-icons.mjs`)
- [ESLint](https://eslint.org/) by Nicholas C. Zakas (MIT) and [cross-env](https://github.com/kentcdodds/cross-env) by Kent C. Dodds (MIT), for linting and cross-platform scripts
- [Playwright](https://playwright.dev/) by Microsoft, for the end-to-end tests: Apache-2.0
- [axe-core](https://github.com/dequelabs/axe-core) and [@axe-core/playwright](https://github.com/dequelabs/axe-core-npm) by Deque Systems, for the accessibility tests: MPL-2.0
- Hosted on [Vercel](https://vercel.com/)