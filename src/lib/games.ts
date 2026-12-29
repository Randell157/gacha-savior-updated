export interface NavLink {
  href: string;
  label: string;
}

export interface Game {
  id: "genshin" | "hsr" | "zzz";
  name: string;
  /** Short line under the name in the game picker */
  description: string;
  /** What the game's section covers, shown on the games hub */
  summary: string;
  /** The game's section; absent while the game is still "Coming soon" */
  href?: string;
  /** App icon in public/: 256×256, transparent rounded corners */
  icon?: string;
  /**
   * The section's pages, shown in the top bar while you're inside it (the first is its overview).
   * A coming-soon game keeps its planned pages here; they show once it has an `href`.
   */
  sections?: NavLink[];
}

export const GAMES: Game[] = [
  {
    id: "genshin",
    name: "Genshin Impact",
    description: "Track characters, weapons and artifacts",
    summary: "Characters, weapons and artifacts.",
    href: "/genshin",
    icon: "/genshinappicon.png",
    sections: [
      { href: "/genshin", label: "Overview" },
      { href: "/genshin/characters", label: "Characters" },
      { href: "/genshin/weapons", label: "Weapons" },
      { href: "/genshin/artifacts", label: "Artifacts" },
      { href: "/genshin/materials", label: "Materials" },
      { href: "/genshin/wishes", label: "Wishes" },
      { href: "/genshin/planner", label: "Planner" },
      { href: "/genshin/timeline", label: "Timeline" },
      { href: "/genshin/teams", label: "Teams" },
      { href: "/genshin/endgame", label: "Endgame" },
    ],
  },
  {
    id: "hsr",
    name: "Honkai: Star Rail",
    description: "Coming soon",
    summary: "Characters, light cones and relics. Planned.",
    icon: "/starrailappicon.png",
    // Planned, from .mockups/game-themes.html (2026-11-27).
    sections: [
      { href: "/hsr", label: "Overview" },
      { href: "/hsr/characters", label: "Characters" },
      { href: "/hsr/light-cones", label: "Light cones" },
      { href: "/hsr/relics", label: "Relics" },
      { href: "/hsr/warps", label: "Warps" },
      { href: "/hsr/planner", label: "Planner" },
    ],
  },
  {
    id: "zzz",
    name: "Zenless Zone Zero",
    description: "Coming soon",
    summary: "Agents, W-Engines and Drive Discs. Planned.",
    icon: "/zzzappicon.png",
    // Planned, from .mockups/game-themes.html (2026-11-27).
    sections: [
      { href: "/zzz", label: "Overview" },
      { href: "/zzz/agents", label: "Agents" },
      { href: "/zzz/w-engines", label: "W-Engines" },
      { href: "/zzz/drive-discs", label: "Drive Discs" },
      { href: "/zzz/signal-search", label: "Signal Search" },
      { href: "/zzz/planner", label: "Planner" },
    ],
  },
];

/**
 * The game whose section a path is in ("/genshin/weapons" is Genshin), or
 * undefined outside every game's section, such as on the hub.
 */
export function gameForPath(pathname: string): Game | undefined {
  return GAMES.find(
    (game) => game.href && (pathname === game.href || pathname.startsWith(`${game.href}/`))
  );
}

/**
 * Whether a top bar link is the current page. A game's overview only matches
 * itself; every other link also matches its sub-pages (a character page is
 * under Characters).
 */
export function isCurrentLink(href: string, pathname: string, overviewHref?: string): boolean {
  if (href === overviewHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
