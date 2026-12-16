"use client";

import { Fragment, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { clearRememberedTabState } from "@/hooks/useRememberedState";
import ProfilePicture from "@/components/ProfilePicture";
import { GAMES, gameForPath, isCurrentLink, type Game, type NavLink } from "@/lib/games";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import Logo from "@/components/Logo";
import { GAME_THEME_PREVIEW, GameThemeMenuItems, ThemeCycleButton, ThemeMenuItems, setGameTheme } from "@/components/ThemeControls";
import { ChevronDown, LogOut, Menu, User } from "lucide-react";
import QuickSearch from "@/components/QuickSearch";
import { SideArtMenuItem } from "@/components/SideArtSwitch";
import { RAIL_BUTTON, RAIL_FOCUS } from "@/components/railStyles";

const INFO_LINKS: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** The site links for outside a game. Signed out, the features live on the home page and there's no hub. */
function siteLinks(signedIn: boolean): NavLink[] {
  return signedIn
    ? [{ href: "/dashboard", label: "Your games" }, ...INFO_LINKS]
    : INFO_LINKS.map((link) => (link.href === "/features" ? { ...link, href: "/#features" } : link));
}

/**
 * In the one-row bar (1,280 px and up, capped at 1,180 px wide) a game's links
 * after the fourth go into a "More" menu when there are more than seven: eight
 * need 680 px, and the bar's middle has 510 to 560 depending on the username's
 * width (cut at 112 px). Option C from `.mockups/header-eight-links.html`; after the
 * test build the user moved Materials in too, since five didn't fit beside
 * "Randell157". The tablet row and the phone menu keep them all.
 */
const BAR_LINKS = 4;
const MAX_BAR_LINKS = 7;

/** The small diamond between the bar's links. */
function Separator() {
  return <span aria-hidden className="ornament h-[5px] w-[5px] shrink-0 rotate-45 bg-rail-line" />;
}

/**
 * The top bar (Codex, `.mockups/shell.html`): dark in both themes. Inside a
 * game: the GS mark, the game menu and the game's sections. Outside: the mark
 * with the name and the site links. On phones the links move into a ☰ menu.
 */
export default function Header() {
  const { user, username, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const game = gameForPath(pathname);
  const signedIn = Boolean(user);
  const home = signedIn ? "/dashboard" : "/";
  const links = game?.sections ?? siteLinks(signedIn);
  const overviewHref = game?.sections?.[0]?.href;
  const navLabel = game ? game.name : "Site";
  const folds = links.length > MAX_BAR_LINKS;

  // The game theme preview is for signed-in testing: however the session ends (log out, deleting the
  // account, an expired session), the site goes back to Codex.
  useEffect(() => {
    if (!loading && !user) setGameTheme("genshin");
  }, [loading, user]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      clearRememberedTabState();
      router.push("/login");
    } catch (error) {
      console.error("Failed to log out", error);
    }
  };

  return (
    <header className="border-b border-rail-line bg-rail text-rail-foreground">
      <div className="mx-auto grid h-14 max-w-page grid-cols-[1fr_auto] items-center gap-x-3 px-4 sm:h-auto sm:gap-y-1 sm:px-5 sm:pt-2.5 lg:px-[30px] xl:h-16 xl:grid-cols-[minmax(max-content,1fr)_auto_1fr] xl:gap-x-4 xl:pt-0">
        <div className="flex min-w-0 items-center gap-2.5">
          {game ? (
            <>
              <Link
                href={home}
                aria-label={signedIn ? "Gacha Savior, your games" : "Gacha Savior home"}
                className={cn("-m-1.5 shrink-0 rounded-sm p-1.5", RAIL_FOCUS)}
              >
                <Logo />
              </Link>
              <Separator />
              <GameMenu game={game} home={home} signedIn={signedIn} />
            </>
          ) : (
            <Link href={home} className={cn("-m-1 flex min-w-0 items-center gap-2.5 rounded-sm p-1", RAIL_FOCUS)}>
              <Logo />
              <span className="truncate font-display text-[15px] font-semibold tracking-[0.06em] max-sm:sr-only">
                Gacha Savior
              </span>
            </Link>
          )}
        </div>

        {/* Under 1,280 px: a second row under the bar (the Genshin links and the right side don't fit one row at
            1,024). Wider: the middle of the bar, moved right of center when the game's name needs the room (the left
            column is never narrower than its content), with the links past the fourth in "More" (BAR_LINKS). Phones:
            the ☰ menu instead. Tab order follows the wide layout. */}
        <nav
          aria-label={navLabel}
          className="order-3 col-span-full -mx-2 hidden h-11 items-center overflow-x-auto sm:flex xl:order-none xl:col-span-1 xl:mx-0 xl:h-full"
        >
          {links.map((link, i) => {
            const current = isCurrentLink(link.href, pathname, overviewHref);
            const folded = folds && i >= BAR_LINKS;
            return (
              <Fragment key={link.href}>
                {i > 0 && (
                  <span className={cn("contents", folded && "xl:hidden")}>
                    <Separator />
                  </span>
                )}
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(barLink(current), folded && "xl:hidden")}
                >
                  {link.label}
                  {current && <CurrentMark />}
                </Link>
              </Fragment>
            );
          })}
          {folds && (
            <MoreMenu links={links.slice(BAR_LINKS)} pathname={pathname} overviewHref={overviewHref} />
          )}
        </nav>

        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <QuickSearch />
          {loading ? (
            <span role="status" className="h-4 w-16 animate-pulse rounded-sm bg-rail-line" aria-label="Loading account" />
          ) : user ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className={cn("h-9 gap-2 px-1.5 text-sm font-semibold", RAIL_BUTTON, "text-rail-foreground")}>
                  <ProfilePicture size={28} />
                  <span className="max-w-28 truncate max-sm:sr-only">{/* Never the email: a cut-off sign-up has no username, and the email shouldn't show on a shared screen. */}
                  {username || "Account"}</span>
                  <ChevronDown className="h-4 w-4 max-sm:hidden" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/profile">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="pb-1 text-xs text-muted-foreground">Theme</DropdownMenuLabel>
                <ThemeMenuItems />
                <DropdownMenuSeparator />
                <SideArtMenuItem />
                {/* Development only, until the Star Rail and ZZZ sections are built. */}
                {GAME_THEME_PREVIEW && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="pb-1 text-xs text-muted-foreground">Game theme (preview)</DropdownMenuLabel>
                    <GameThemeMenuItems />
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-danger-text focus:text-danger-text">
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <ThemeCycleButton className={RAIL_BUTTON} />
              <Link
                href="/login"
                className={cn(
                  "-mx-1 flex h-11 items-center rounded-sm px-1 text-sm font-bold text-rail-foreground hover:underline underline-offset-4",
                  RAIL_FOCUS
                )}
              >
                Log in
              </Link>
            </>
          )}
          <PhoneMenu links={links} label={navLabel} pathname={pathname} overviewHref={overviewHref} isGame={Boolean(game)} />
        </div>
      </div>
    </header>
  );
}

/** A link in the bar's middle (or the tablet row): bold with a gold diamond under it when it's the current page. */
function barLink(current: boolean) {
  return cn(
    "relative flex h-full items-center whitespace-nowrap px-3.5 text-sm transition-colors xl:px-3 2xl:px-3.5",
    current ? "font-bold text-rail-foreground" : "text-rail-muted hover:text-rail-foreground",
    RAIL_FOCUS
  );
}

function CurrentMark() {
  return (
    <span
      aria-hidden
      className="ornament absolute bottom-1.5 left-[calc(50%-3.5px)] h-[7px] w-[7px] rotate-45 bg-rail-gold xl:bottom-2.5"
    />
  );
}

/** "More ▾" at the end of the one-row bar, holding the links past the fourth; marked like a link when one of them is open. */
function MoreMenu({ links, pathname, overviewHref }: { links: NavLink[]; pathname: string; overviewHref?: string }) {
  const currentLink = links.find((link) => isCurrentLink(link.href, pathname, overviewHref));
  return (
    <span className="hidden h-full items-center xl:flex">
      <Separator />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className={cn(barLink(!!currentLink), "gap-1")}>
          {/* The mark sits under the word, not the word and the arrow together. */}
          <span className="relative flex h-full items-center">
            More
            {currentLink && <CurrentMark />}
          </span>
          {currentLink && <span className="sr-only">, current page: {currentLink.label}</span>}
          <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {links.map((link) => {
            const current = link === currentLink;
            return (
              <DropdownMenuItem key={link.href} asChild className={cn("cursor-pointer gap-3 py-2", current && "bg-accent font-bold")}>
                <Link href={link.href} aria-current={current ? "page" : undefined}>
                  {link.label}
                  {current && <span aria-hidden className="diamond ml-auto" />}
                </Link>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

/** "Genshin Impact ▾": back to the hub, switch games (or see what's coming), and the info pages. */
function GameMenu({ game, home, signedIn }: { game: Game; home: string; signedIn: boolean }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "-ml-1.5 h-9 min-w-0 gap-2 px-2 font-display text-[15px] font-semibold tracking-[0.05em]",
            RAIL_BUTTON,
            "text-rail-foreground"
          )}
        >
          {game.icon && (
            <Image src={game.icon} alt="" width={26} height={26} className="hidden rounded-md sm:block" />
          )}
          <span className="truncate">{game.name}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuItem asChild className="cursor-pointer gap-3 py-2">
          <Link href={home}>
            <Logo className="h-7 w-7 text-gold" />
            {signedIn ? "Your games" : "Home"}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="pb-1 text-xs text-muted-foreground">Games</DropdownMenuLabel>
        {GAMES.map((g) => {
          const current = g.id === game.id;
          const body = (
            <>
              {g.icon && (
                <Image
                  src={g.icon}
                  alt=""
                  width={30}
                  height={30}
                  className={cn("shrink-0 rounded-[7px]", !g.href && "grayscale")}
                />
              )}
              <span className="min-w-0">
                <span className={cn("block", current && "font-bold")}>{g.name}</span>
                <span className="block text-xs text-muted-foreground">{g.href ? g.description : "Coming soon"}</span>
              </span>
              {current && <span aria-hidden className="diamond ml-auto" />}
            </>
          );
          return g.href ? (
            <DropdownMenuItem key={g.id} asChild className={cn("cursor-pointer gap-3 py-2", current && "bg-accent")}>
              <Link href={g.href} aria-current={current ? "page" : undefined}>
                {body}
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={g.id} disabled className="gap-3 py-2">
              {body}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        {siteLinks(signedIn)
          .filter((link) => link.href !== "/dashboard")
          .map((link) => (
            <DropdownMenuItem key={link.href} asChild className="cursor-pointer">
              <Link href={link.href}>{link.label}</Link>
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Phones only: the bar's links as a menu, the current one marked with a gold diamond. */
function PhoneMenu({
  links,
  label,
  pathname,
  overviewHref,
  isGame,
}: {
  links: NavLink[];
  label: string;
  pathname: string;
  overviewHref?: string;
  isGame: boolean;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative h-9 w-9 border border-rail-line after:absolute after:-inset-1 sm:hidden", RAIL_BUTTON, "text-rail-foreground")}
          aria-label={isGame ? `${label} sections` : "Pages"}
        >
          <Menu className="h-5 w-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(18rem,calc(100vw-1rem))]">
        <DropdownMenuLabel className="pb-1 text-xs text-muted-foreground">{isGame ? label : "Pages"}</DropdownMenuLabel>
        {links.map((link) => {
          const current = isCurrentLink(link.href, pathname, overviewHref);
          return (
            <DropdownMenuItem key={link.href} asChild className={cn("cursor-pointer py-2.5", current && "bg-accent font-bold")}>
              <Link href={link.href} aria-current={current ? "page" : undefined}>
                {link.label}
                {current && <span aria-hidden className="diamond ml-auto" />}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
