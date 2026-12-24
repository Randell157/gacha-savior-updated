# Codex design system

The look of version 1.3 (Phase 8 in [DESIGN_ARCHIVE.md](DESIGN_ARCHIVE.md)): **B2 Codex**, picked by the user on 2026-11-27 from `.mockups/redesign.html`. Your account kept like a record book from the game's world: ivory parchment and brown ink in light mode, a warm night in dark mode, gold rules, and small diamonds as the only ornament. Every page uses it since 1.3; it replaced the old indigo gradient and white panels.

The tokens live in [`src/app/globals.css`](../src/app/globals.css) (CSS variables and the Codex classes) and [`tailwind.config.ts`](../tailwind.config.ts) (the Tailwind names for them). The fonts load in [`src/app/layout.tsx`](../src/app/layout.tsx). Every token and restyled component is on the hidden page **`/dev/design`**, which exists only under `npm run dev` / `dev:emu` and is a 404 in production.

## Rules

- **Use the tokens, not raw colors.** `bg-card`, `text-muted-foreground`, `border-line`, `text-gold` and so on, never `bg-white` or `text-gray-500`. The tokens already change with the theme, so they need no `dark:` partner. A raw color still needs one.
- **Gold is for structure and emphasis:** rules, frames, the current section, focus rings, headline numbers. It is not a fill for big areas.
- **Element colors only where an element is meant** (a character's element, a reaction). **Rarity colors only for rarity.** Nothing else gets a hue; red is only for danger.
- **One ornament:** the diamond (`.diamond`, the constellation diamonds, the separators in the top bar, the two top corners of a `.frame`). No other corner flourishes, no gradients on panels, no glassy blur.
- **Frames sum things up, ledgers list things.** A page has at most a few `.frame` panels; everything long is a `.ledger` table or a grid of tiles on the ground.
- Copy, accessibility and motion rules from `CLAUDE.md` still hold: WCAG 2.1 AA in both themes, sentence case, motion under 300 ms with a reduced-motion version.

## Color

Theme colors are HSL triples in CSS variables, so Tailwind can add opacity (`bg-card/80`, `border-line/45`). The element and rarity colors are plain hex, so they take no opacity modifier (`border-rarity-5/50` doesn't work); mix them with `color-mix()` in CSS if needed. The `.light` class repeats the light values, so a part of a page can show the light theme inside the dark one (only `/dev/design` does this). Eight tokens always equal another one, in every theme, and are set once from it in `globals.css`: `--border` from `--line`, `--ring` from `--gold`, `--popover` from `--card`, `--accent` from `--secondary`, and the card, popover, secondary and accent `-foreground` tokens from `--foreground`.

### Surfaces and lines

| Token | Tailwind | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| `--background` | `bg-background` | `#ebe3d1` parchment | `#13111a` night | The page ground |
| `--card`, `--popover` | `bg-card`, `bg-popover` | `#f7f1e3` ivory | `#1c1925` | Panels, frames, menus, dialogs |
| `--muted` | `bg-muted` | `#e4dbc6` | `#24202e` | Tab lists, skeletons, quiet fills |
| `--accent`, `--secondary` | `bg-accent`, `bg-secondary` | `#e2d7bd` | `#2a2534` | Hover, selected rows, secondary buttons |
| `--primary` | `bg-primary` | `#33291d` ink | `#d8b66c` gold | Filled buttons (ink by day, gold at night) |
| `--destructive` | `bg-destructive` | `#9e3526` | `#9e3526` | Delete buttons, with white text |
| `--line`, `--border` | `border-line`, `border` | `#b89a5c` | `#7a6339` | Gold rules, panel borders (decorative) |
| `--input` | `border-input` | `#937a49` | `#87703f` | Control borders, 3:1 against ground and panel |
| `--ring` | `ring-ring` | `#6e521a` | `#d8b66c` | Focus rings |
| `--rail` | `bg-rail` | `#2a2218` | `#0c0a10` | The top bar, dark in both themes |
| `--rail-foreground` / `-muted` / `-line` / `-gold` | `text-rail-foreground` … | `#f1e6cc` / `#cdbf9f` / `#7a6339` / `#d8b66c` | same | Text, idle links, separators and the current-section diamond on the top bar |

### Text

| Token | Tailwind | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| `--foreground` | `text-foreground` | `#33291d` | `#efe6d2` | Body text and headings |
| `--ink-2` | `text-ink-2` | `#4d4132` | `#d3c8b0` | Secondary text, descriptions |
| `--muted-foreground` | `text-muted-foreground` | `#65574a` | `#ada28a` | Captions, table headers, small labels; the floor for small text |
| `--gold` | `text-gold` | `#6e521a` | `#d8b66c` | Emphasis, links, headline numbers |
| `--danger-text` | `text-danger-text` | `#9e3526` | `#ec7b66` | Error text and destructive alerts |

### Contrast, measured

WCAG 2.1 ratios, measured with the formula in the spec on 2026-11-27. Text needs 4.5:1 (3:1 for 24 px and up, or 19 px bold); control borders and focus rings need 3:1. Everything below passes.

| Pair | Light | Dark |
| --- | --- | --- |
| Foreground on ground / panel / muted / accent | 11.14 / 12.64 / 10.33 / 9.95 | 15.07 / 13.92 / 12.81 / 11.98 |
| Ink 2 on ground / panel / muted / accent | 7.76 / 8.80 / 7.20 / 6.94 | 11.27 / 10.42 / 9.58 / 8.96 |
| Muted on ground / panel / muted / accent | 5.45 / 6.18 / 5.06 / 4.87 | 7.40 / 6.84 / 6.29 / 5.88 |
| Gold on ground / panel / muted / accent | 5.70 / 6.46 / 5.29 / 5.09 | 9.64 / 8.91 / 8.20 / 7.66 |
| Danger on ground / panel / muted / accent | 5.50 / 6.23 / 5.10 / 4.91 | 6.76 / 6.25 / 5.75 / 5.37 |
| Primary foreground on primary | 12.64 | 9.64 |
| White on destructive | 7.02 | 7.02 |
| Top bar text / idle link / gold on the bar | 12.63 / 8.62 / 8.08 | 15.87 / 10.83 / 10.15 |
| Input border on ground / panel (3:1) | 3.21 / 3.64 | 3.94 / 3.64 |
| Focus ring on ground / panel (3:1) | 5.70 / 6.46 | 9.64 / 8.91 |

The gold rule (`--line`) is 2.39:1 on the light panel: fine for decoration and for the edges of menus and dialogs, never the only edge of a control. Use `border-input` for anything you can press or type into. `--input` is measured on ground and panel only (it's 2.98 and 2.87:1 on light muted and accent), so don't put inputs on those fills.

### Elements

Set an element class (`el-pyro`, `el-hydro`, `el-anemo`, `el-electro`, `el-dendro`, `el-cryo`, `el-geo`) on a wrapper, then use what's inside:

- `.el-glow` behind character art: a soft glow of the element at night, a 3 px element edge along the bottom on parchment (the user's pick in step 1). Its light-mode ground is `--art-ground` (`#efe6d1`), a touch darker than the panel so white art edges show.
- `.el-pip`: a small element diamond on a tile's corner.
- `.text-el`: the element's name or anything written in its color, using the text-safe shade.

| Element | Fill (glows, edges, pips) | Text, light (ground / panel) | Text, dark (ground / panel) |
| --- | --- | --- | --- |
| Pyro | `#e2553a` | `#ac412c` (4.64 / 5.26) | `#e2553a` (4.98 / 4.60) |
| Hydro | `#2e8be6` | `#2265a8` (4.70 / 5.34) | `#2e8be6` (5.30 / 4.90) |
| Anemo | `#2fb59a` | `#1d705f` (4.65 / 5.27) | `#2fb59a` (7.30 / 6.75) |
| Electro | `#9b5de5` (dark `#a167e7`) | `#7c4ab7` (4.67 / 5.30) | `#a167e7` (5.00 / 4.62) |
| Dendro | `#5fa324` | `#427019` (4.61 / 5.23) | `#5fa324` (6.01 / 5.56) |
| Cryo | `#4fb3d6` | `#2f6b80` (4.65 / 5.27) | `#4fb3d6` (7.79 / 7.20) |
| Geo | `#d29a12` | `#805e0b` (4.67 / 5.29) | `#d29a12` (7.46 / 6.89) |

The fills are decoration next to a name in text, so they don't need 3:1 on their own. The text shades are measured on ground and panel only: on the muted and accent fills (hover and selected rows) some drop below 4.5:1, so a highlighted row shows the element or rarity as a pip or border, not as colored text.

### Rarity

| Rarity | Border (`border-rarity-5` …) | Text, light | Text, dark |
| --- | --- | --- | --- |
| 5★ | `#c99a1e` | `#7d5f13` (4.67 / 5.30) | `#e6c35c` (10.98 / 10.14) |
| 4★ | `#9a7fd6` | `#6d5a98` (4.61 / 5.23) | `#b7a2ec` (8.37 / 7.73) |
| 3★ | `#5b8fc7` | `#42678f` (4.61 / 5.23) | `#8fb8e0` (9.00 / 8.31) |

Text classes are `text-rarity-5-text`, `text-rarity-4-text`, `text-rarity-3-text`, on ground or panel only, as with the element text. Always pair a rarity color with the star count in text. `rarityEdge(r)` and `rarityText(r)` in `src/lib/genshinCharacters.ts` return the edge and text classes (nothing below 3★).

**Item and portrait tiles** (Phase 8 step 5): icons and portraits sit on the art ground (`bg-art`) with a 1 px edge in their rarity's color and the bottom-right corner cut (14 px on large tiles, 10 px on cards, 6 px on small icons), as `RarityIcon` draws them. Character art also gets `.el-glow` where its element is known. On the roster only 5★ tiles get the gold edge (4★ keep the gold rule), as B2 drew it, so the 5★s stand out in a grid of 124; owned tiles also carry the element's diamond (`.el-pip`) in the top-left corner, and tiles you don't own are dashed and grayed out. The game's colored rarity gradients are no longer used.

**Counts and states without hue:** missing amounts (materials still short, "35 short") are bold ink, things you have enough of are a gold ✓, progress bars are gold on the muted fill, a ticked farming row fades with a gold strike-through, and Crit Value tiers go from ink fill (excellent) to gold outline (great), muted fill (good) and plain (the rest). Red stays for danger only.

## Type

Two free fonts from Google Fonts, served from the site by `next/font` (no request to Google from the browser), both under the SIL Open Font License 1.1 and credited in the README:

- **Cinzel** (500, 600, 700), `font-display`: page titles, section titles, the brand name, headline numbers. Always weight 600 unless noted; letter-spacing 0.03 em. Never for running text or below 14 px.
- **Nunito Sans**, `font-sans` (the body default): everything else. Numbers in tables use `tabular-nums` (the `.ledger` and `Table` set it).

| Role | Class | Size / line height | Font |
| --- | --- | --- | --- |
| Hero (home page) | `font-display text-hero font-semibold` | 44 px / 1.12 | Cinzel 600 |
| Page title | `font-display text-title font-semibold` | 34 px / 1.2 | Cinzel 600 |
| Section title | `.section-title` | 16 px, with a gold rule fading out after it | Cinzel 600 |
| Card or frame heading | `font-display text-lg font-semibold` | 18 px | Cinzel 600 |
| Body | `text-base` | 16 px / 1.5 | Nunito Sans 400 |
| Controls, tables, tiles | `text-sm` | 14 px | Nunito Sans 400–700 |
| Captions, table headers | `text-xs text-muted-foreground` | 12 px | Nunito Sans 600 |

On phones the hero drops to 32 px and the page title to 28 px (`text-[2rem]`, `text-[1.75rem]` at the `max-sm` breakpoint), as in the mockup.

## Layout and spacing

- **Content width:** `max-w-page` (1,180 px), centered, under the full-width top bar.
- **Gutters:** 30 px on desktop, 16 px on phones. **Gaps between sections:** 24 px (`gap-6`).
- **Spacing:** Tailwind's 4 px scale. The common steps are 4, 8, 12, 16, 24 and 32 px.
- **Frame padding:** 24 px, 18 px under 560 px wide (built into `.frame`).
- **Ledger rows:** 32 px tall, 10 px side padding.

## Radius, borders and shadows

- **Radius:** `--radius` is 5 px: `rounded-lg` 5 px, `rounded-md` 3 px (buttons, inputs, menus), `rounded-sm` 1 px. Panels, frames, cards and dialogs are square (`rounded-none`). Character art tiles are square except a 14 px bottom-right corner (`rounded-br-[14px]`), as in the mockup. Nothing is pill-shaped.
- **Borders:** 1 px. Panels and tiles use `border-line`; controls use `border-input`; ledger rows use `border-line/45`; the ledger header rule is `border-gold`.
- **Double frame** (`.frame`): a 1 px gold border plus a 1 px gold outline 6 px inside it, and an 8 px diamond in ground color on each top corner. Frames sit on the page ground, not inside a card or another panel, or the corner diamonds won't match.
- **Shadows:** none on panels. Only things that float (menus, popovers, selects, dialogs, the sheet) get `shadow-pop`, a soft warm shadow. In dark mode the element glow does the work a shadow would.

## Components

The shadcn components in `src/components/ui/` keep their API and are restyled through the theme variables:

- **Button:** `default` is ink on parchment and gold at night; `outline` is a 1 px `border-input` on transparent; `secondary` and `ghost` use the accent fill; `link` is gold text with a gold underline; `destructive` is `#9e3526` with white text. All are 3 px rounded and semibold.
- **Card:** square, `border-line`, `bg-card`, no shadow. Section titles inside it are gold (`.section-title`). Use a `.frame` instead when the panel sums something up.
- **Table:** the ledger look: a gold rule under the header, 32 px rows, faint gold row lines, tabular numbers.
- **Tabs:** a muted list; the active tab is ivory with a 2 px gold line under it.
- **Input, Select:** `bg-background` inside panels (they read as a slight inset), `border-input`, the gold focus ring.
- **Dialog, Sheet, Popover, Dropdown, Select menu:** `bg-card`, `border-line`, `shadow-pop`.
- **Switched off while offline** (`useOfflineLock`, `[data-offline-lock]` in `globals.css`): a dashed `border-input` edge, no fill and `text-muted-foreground`, never see-through, so the words still pass contrast; words-only controls lose their underline instead. One `OfflineNote` line per group (13 px, a gold Wi-Fi-off icon) says why. A switch that's off this way, or `disabled`, keeps its knob's place and says "On" or "Off".
- **Offline banner:** a `bg-muted` strip under the top bar with a gold rule below, 14 px `text-ink-2`; it scrolls away.
- **Alert:** `bg-card` with a gold line; the destructive one uses `text-danger-text`.
- **Command (quick search):** the selected row uses the accent fill.

### Codex classes (`globals.css`)

| Class | What it is |
| --- | --- |
| `.frame` | Summary panel with the double gold line and a small diamond on each top corner |
| `.section-title` | Cinzel section heading in gold, with a gold rule fading out after it |
| `.ledger` | Plain data table: gold header rule, 32 px rows; row headers (`<th scope="row">`) in the body read like cells |
| `.diamond` | The 7 px gold diamond |
| `.constellation` | Six linked diamonds: `<i>` for each (add `data-on` when unlocked), `<s>` for the links between them; give the row `role="img"` and an `aria-label` such as "Constellation 2 of 6" |
| `.el-*`, `.el-glow`, `.el-pip`, `.text-el` | Element colors, above |

### The top bar

64 px tall, dark in both themes (`bg-rail`): on the left the GS monogram in a gold diamond, then "Gacha Savior" in Cinzel outside a game, or the game menu ("Genshin Impact ▾") inside one; the site links or the current game's sections in the middle with 5 px diamonds between them and a 7 px gold diamond under the current one, quick search (Ctrl+K) and the account menu on the right. Under 1,280 px (`xl`) the links move to a second 44 px row, and a game with more than seven sections (Genshin) keeps that row at every width, so none hides in a menu; on phones (under 640 px, `sm`) a ☰ button opens them as a menu instead (the user's change in step 3). Inside a game, the game's name is a menu for switching games. Built in `src/components/header.tsx`; `/dev/design` shows a static sample.

## Game themes

Codex is the site's own look and Genshin's. Each game's section may later get a theme of its own on top of it (the user's choice, 2026-11-27, from `.mockups/game-themes.html`), so the site still feels like one place:

- **A game may change:** the colors (ground, panel, accent and its text shade, lines, the top bar's colors), the ornament shape, the frame style and the heading font (the mockup also clipped ZZZ's tile corners; that comes with its pages).
- **Always the site's:** the layout, spacing, the top bar's shape and links, ledgers, Nunito Sans for text, and the hub, account and info pages (always Codex, except while the preview below themes the whole site). The home hero's ivory headline and gold 5★ wall borders are fixed colors on the night background and don't follow the preview.

| Theme | Feel | Accent (light / dark) | Ornament | Frames | Headings |
| --- | --- | --- | --- | --- | --- |
| Genshin (Codex) | A record book | `#6e521a` / `#d8b66c` gold | Diamond | Double gold line, corner diamonds | Cinzel |
| Star Rail | A starship log | `#2c5488` / `#a9c8f2` star blue | Four-point star | One line, a lit top edge | Marcellus |
| Zenless Zone Zero | City signage | `#3f5a00` olive / `#c8f03a` acid green | Slanted bar | Hard 2 px line, offset shadow | Oswald, in capitals |

Their colors are in `globals.css` under `[data-game-theme="hsr"]` and `[data-game-theme="zzz"]`. Measured like the Codex tables: in both themes of both games every text pair is 4.5:1 or more on ground, panel, muted and accent (lowest 4.88:1, Star Rail light), and control borders and focus rings are 3:1 or more. Ornaments are anything with the `ornament` class or `.diamond`; mark new ones the same way, as real elements rather than `::before` (a hollow one also gets `ornament-hollow`). Diamonds that hold text (the home steps, the 404 badge) stay unmarked, since a clip-path would cut the text. Center an ornament with `left-[calc(50%-…)]`, not a translate, since the themes scale it.

**For now this is a preview, in development only** (the user's choice for 1.3): on `npm run dev` or `dev:emu`, the account menu's **Game theme (preview)** puts `data-game-theme` on `<html>` so the whole site can be tried in each theme. The live site hides it and always shows Codex (`GAME_THEME_PREVIEW` in `src/components/ThemeControls.tsx`). When a game gets its own section, its pages will carry the theme instead.

## Motion

Unchanged from version 1.2, and every animation stays under 300 ms:

- `.press`: pressable things shrink to 0.97 on press (150–160 ms).
- `.fade-up` (180 ms, rises 6 px) and `.fade-in` (150 ms) for new text.
- `.wall-in` (300 ms) for the home page's portrait wall.
- Dialogs open in 180 ms and close in 120 ms; the sheet slides in 280 ms and out in 200 ms.
- Easing: `ease-out-strong` (`cubic-bezier(0.23, 1, 0.32, 1)`) and `ease-drawer` for the sheet.
- **Reduce motion:** things fade but don't move or grow; the sheet (unused since the top bar replaced the ☰ side sheet) still slides, as the user asked for the old ☰ menu.

## Checking

- `/dev/design` shows both themes side by side; menus, dialogs and popovers open outside the columns and follow the site theme, which the page's theme choice switches.
- axe-core (WCAG 2.1 A and AA) on `/dev/design` in both themes, and the contrast tables above, are the check for this file. When a token changes, measure again and update the tables.
