"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * Light / dark / system theme, stored by next-themes in localStorage
 * ("theme") and applied as the `dark` class on <html> before the page paints.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <GameThemeSync />
      {children}
    </NextThemesProvider>
  );
}

const THEMES = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

const noopSubscribe = () => () => {};

/** False during server rendering and hydration, when the stored theme isn't known yet. */
function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Three buttons: Light, Dark, System (the /dev/design page; menus use ThemeMenuItems). */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <div role="group" aria-label="Theme" className="flex gap-1">
      {THEMES.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setTheme(value)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1 rounded-md border border-input px-2 py-1 text-xs",
              active ? "border-primary bg-primary font-bold text-primary-foreground" : "hover:bg-accent"
            )}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Light, Dark and System as radio items, for inside a dropdown menu (the account menu). */
export function ThemeMenuItems() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <DropdownMenuRadioGroup aria-label="Theme" value={mounted ? theme : undefined} onValueChange={setTheme}>
      {THEMES.map(({ value, label, Icon }) => (
        <DropdownMenuRadioItem
          key={value}
          value={value}
          // Picking a theme keeps the menu open, so the change can be seen and undone.
          onSelect={(event) => event.preventDefault()}
          className="cursor-pointer gap-2"
        >
          <Icon className="h-4 w-4" aria-hidden />
          {label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** Icon button for signed-out visitors (the top bar passes its own colors); each click moves Light → Dark → System. */
export function ThemeCycleButton({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const index = Math.max(0, THEMES.findIndex((t) => t.value === theme));
  const current = mounted ? THEMES[index] : THEMES[2];
  const next = THEMES[(index + 1) % THEMES.length];
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("relative h-9 w-9 after:absolute after:-inset-1", className)}
      onClick={() => setTheme(next.value)}
      aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
      title={`Theme: ${current.label}`}
    >
      <current.Icon className="h-4 w-4" />
    </Button>
  );
}

/*
 * Game theme preview (Phase 8, docs/DESIGN_SYSTEM.md "Game themes"): Codex as Genshin's, or the planned
 * Star Rail and ZZZ themes tried on the whole site. Stored on this device and put on <html> as
 * data-game-theme, which the theme blocks in globals.css read. Logging out goes back to Codex.
 * Development only (the user's choice for 1.3): the live site always shows Codex, even with a
 * stored choice, until the Star Rail and ZZZ sections are built.
 */
export const GAME_THEME_PREVIEW = process.env.NODE_ENV === "development";

export const GAME_THEMES = [
  { value: "genshin", label: "Genshin (Codex)" },
  { value: "hsr", label: "Star Rail" },
  { value: "zzz", label: "Zenless Zone Zero" },
] as const;
export type GameTheme = (typeof GAME_THEMES)[number]["value"];

const GAME_THEME_KEY = "gachasavior:gameTheme";
const gameThemeListeners = new Set<() => void>();

function readGameTheme(): GameTheme {
  if (!GAME_THEME_PREVIEW) return "genshin";
  try {
    const stored = localStorage.getItem(GAME_THEME_KEY);
    return GAME_THEMES.some((t) => t.value === stored) ? (stored as GameTheme) : "genshin";
  } catch {
    return "genshin";
  }
}

function subscribeGameTheme(listener: () => void) {
  gameThemeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    gameThemeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function setGameTheme(theme: GameTheme) {
  try {
    if (theme === "genshin") localStorage.removeItem(GAME_THEME_KEY);
    else localStorage.setItem(GAME_THEME_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  applyGameTheme(theme);
  gameThemeListeners.forEach((listener) => listener());
}

function applyGameTheme(theme: GameTheme) {
  const root = document.documentElement;
  if (theme === "genshin") delete root.dataset.gameTheme;
  else root.dataset.gameTheme = theme;
}

export function useGameTheme(): GameTheme {
  return useSyncExternalStore(subscribeGameTheme, readGameTheme, () => "genshin");
}

/** Keeps <html data-game-theme> in step with the stored choice (also across tabs). */
function GameThemeSync() {
  const theme = useGameTheme();
  useEffect(() => applyGameTheme(theme), [theme]);
  return null;
}

/** The three game themes as radio items, for the account menu. */
export function GameThemeMenuItems() {
  const theme = useGameTheme();
  return (
    <DropdownMenuRadioGroup
      aria-label="Game theme (preview)"
      value={theme}
      onValueChange={(value) => setGameTheme(value as GameTheme)}
    >
      {GAME_THEMES.map(({ value, label }) => (
        <DropdownMenuRadioItem
          key={value}
          value={value}
          onSelect={(event) => event.preventDefault()}
          className="cursor-pointer"
        >
          {label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
