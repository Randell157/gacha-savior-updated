"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useLogOut } from "@/components/LogOut";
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
import { ChevronDown, Compass, Download, LogOut, Menu, User } from "lucide-react";
import QuickGuide from "@/components/QuickGuide";
import QuickSearch from "@/components/QuickSearch";
import { SideArtMenuItem } from "@/components/SideArtSwitch";
import { InstallAppDialog, triggerInstallPrompt, useInstallMode } from "@/components/InstallApp";
import { RAIL_BUTTON, RAIL_FOCUS } from "@/components/railStyles";

const INFO_LINKS: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** Signed out, the features live on the home page. */
function infoLinks(signedIn: boolean): NavLink[] {
  return signedIn ? INFO_LINKS : INFO_LINKS.map((link) => (link.href === "/features" ? { ...link, href: "/#features" } : link));
}

/** The site links for outside a game. Signed out there's no hub. */
function siteLinks(signedIn: boolean): NavLink[] {
  return [...(signedIn ? [{ href: "/dashboard", label: "Your games" }] : []), ...infoLinks(signedIn)];
}

/** A link's `prefetch`: off for the home page and its sections, the usual for the rest. */
const prefetchFor = (href: string) => (href === "/" || href.startsWith("/#") ? false : undefined);

/**
 * More links than this don't fit the one-row bar (1,280 px and up, capped at 1,180 px wide):
 * eight already need about 680 px, and the bar's middle has 510 to 560. Those
 * keep the second row under the bar at every width, as on tablets, so none hides
 * in a menu (option A from `.mockups/header-more-menu.html`, critique of
 * 2026-12-17; it replaced the "More" menu of `.mockups/header-eight-links.html`).
 */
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
  const installMode = useInstallMode();
  const [installDialogOpen, setInstallDialogOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  /** The menu is closing because a dialog is opening, so focus goes there, not back to the menu's button. */
  const openingDialog = useRef(false);
  const { logOut, dialog: logOutDialog } = useLogOut(() => accountTriggerRef.current?.focus());
  const pathname = usePathname();
  const game = gameForPath(pathname);
  const signedIn = Boolean(user);
  const home = signedIn ? "/dashboard" : "/";
  const links = game?.sections ?? siteLinks(signedIn);
  const overviewHref = game?.sections?.[0]?.href;
  // Too many links for one row: keep the second row at every width.
  const twoRows = links.length > MAX_BAR_LINKS;

  // The game theme preview is for signed-in testing: however the session ends (log out, deleting the
  // account, an expired session), the site goes back to Codex.
  useEffect(() => {
    if (!loading && !user) setGameTheme("genshin");
  }, [loading, user]);

  // When the links scroll sideways, bring the current one into view if it's cut off: on opening a page,
  // and when the bar's width changes. Not scrollIntoView, which could scroll the page too.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => {
      const link = nav.querySelector('[aria-current="page"]')?.getBoundingClientRect();
      const row = nav.getBoundingClientRect();
      if (!link || (link.left >= row.left && link.right <= row.right)) return;
      nav.scrollLeft += link.left + link.width / 2 - (row.left + row.width / 2);
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <header className="border-b border-rail-line bg-rail text-rail-foreground">
      <div
        className={cn(
          "mx-auto grid h-14 max-w-page grid-cols-[1fr_auto] items-center gap-x-3 px-4 sm:h-auto sm:gap-y-1 sm:px-5 sm:pt-2.5 lg:px-[30px]",
          twoRows ? "xl:gap-x-4" : "xl:h-16 xl:grid-cols-[minmax(max-content,1fr)_auto_1fr] xl:gap-x-4 xl:pt-0"
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {game ? (
            <>
              <Link
                href={home}
                prefetch={prefetchFor(home)}
                aria-label={signedIn ? "Gacha Savior, your games" : "Gacha Savior home"}
                className={cn("-m-1.5 shrink-0 rounded-sm p-1.5", RAIL_FOCUS)}
              >
                <Logo />
              </Link>
              <Separator />
              <GameMenu game={game} home={home} signedIn={signedIn} />
            </>
          ) : (
            <Link
              href={home}
              prefetch={prefetchFor(home)}
              className={cn("-m-1 flex min-w-0 items-center gap-2.5 rounded-sm p-1", RAIL_FOCUS)}
            >
              <Logo />
              <span className="truncate font-display text-[15px] font-semibold tracking-[0.06em] max-sm:sr-only">
                Gacha Savior
              </span>
            </Link>
          )}
        </div>

        {/* Under 1,280 px, and at every width for a game with more than MAX_BAR_LINKS sections: a second row
            under the bar (the Genshin links and the right side don't fit one row). Otherwise, from 1,280: the middle of
            the bar, moved right of center when the name needs the room (the left column is never narrower than its
            content). Phones: the ☰ menu instead. Tab order follows the wide layout. */}
        <nav
          ref={navRef}
          data-guide="pages"
          aria-label={game ? game.name : "Site"}
          className={cn(
            // No fixed height: the scrollbar goes under the links instead of squeezing them.
            "rail-scroll order-3 col-span-full -mx-2 hidden items-center overflow-x-auto sm:flex",
            !twoRows && "xl:order-none xl:col-span-1 xl:mx-0 xl:h-full"
          )}
        >
          {links.map((link, i) => {
            const current = isCurrentLink(link.href, pathname, overviewHref);
            return (
              <Fragment key={link.href}>
                {i > 0 && <Separator />}
                <Link
                  href={link.href}
                  prefetch={prefetchFor(link.href)}
                  aria-current={current ? "page" : undefined}
                  className={barLink(current, twoRows)}
                >
                  {link.label}
                  {current && <CurrentMark inRow={twoRows} />}
                </Link>
              </Fragment>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <QuickSearch />
          {loading ? (
            <span role="status" className="h-4 w-16 animate-pulse rounded-sm bg-rail-line" aria-label="Loading account" />
          ) : user ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button ref={accountTriggerRef} variant="ghost" className={cn("h-9 gap-2 px-1.5 text-sm font-semibold", RAIL_BUTTON, "text-rail-foreground")}>
                  <ProfilePicture size={28} />
                  {/* Never the email: a cut-off sign-up has no username, and the email shouldn't show on a shared screen. */}
                  <span className="max-w-28 truncate max-sm:sr-only">{username || "Account"}</span>
                  <ChevronDown className="h-4 w-4 max-sm:hidden" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60"
                onCloseAutoFocus={(event) => {
                  if (openingDialog.current) {
                    openingDialog.current = false;
                    event.preventDefault();
                  }
                }}
              >
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/profile">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    openingDialog.current = true;
                    setGuideOpen(true);
                  }}
                  aria-haspopup="dialog"
                  className="cursor-pointer"
                >
                  <Compass className="mr-2 h-4 w-4" aria-hidden />
                  Quick guide
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <MenuHeading>Theme</MenuHeading>
                <ThemeMenuItems />
                <DropdownMenuSeparator />
                <SideArtMenuItem />
                {/* Development only, until the Star Rail and ZZZ sections are built. */}
                {GAME_THEME_PREVIEW && (
                  <>
                    <DropdownMenuSeparator />
                    <MenuHeading>Game theme (preview)</MenuHeading>
                    <GameThemeMenuItems />
                  </>
                )}
                {installMode !== "hidden" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => {
                        if (installMode === "ios") {
                          openingDialog.current = true;
                          setInstallDialogOpen(true);
                        } else {
                          void triggerInstallPrompt();
                        }
                      }}
                      aria-haspopup={installMode === "ios" ? "dialog" : undefined}
                      className="cursor-pointer"
                    >
                      <Download className="mr-2 h-4 w-4" aria-hidden />
                      Install app
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    openingDialog.current = true;
                    logOut();
                  }}
                  className="cursor-pointer text-danger-text focus:text-danger-text"
                >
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
          <PhoneMenu links={links} game={game} pathname={pathname} overviewHref={overviewHref} />
        </div>
      </div>
      {logOutDialog}
      <QuickGuide open={guideOpen} onOpenChange={setGuideOpen} onCloseFocus={() => accountTriggerRef.current?.focus()} />
      <InstallAppDialog
        open={installDialogOpen}
        onOpenChange={setInstallDialogOpen}
        onCloseFocus={() => accountTriggerRef.current?.focus()}
      />
    </header>
  );
}

/** A small heading inside a menu. */
function MenuHeading({ children }: { children: React.ReactNode }) {
  return <DropdownMenuLabel className="pb-1 text-xs text-muted-foreground">{children}</DropdownMenuLabel>;
}

/** A link in the bar's middle (or the second row): bold with a gold diamond under it when it's the current page. */
function barLink(current: boolean, inRow: boolean) {
  return cn(
    "relative flex h-11 items-center whitespace-nowrap px-3.5 text-sm transition-colors",
    !inRow && "xl:h-full xl:px-3 2xl:px-3.5",
    current ? "font-bold text-rail-foreground" : "text-rail-muted hover:text-rail-foreground",
    RAIL_FOCUS
  );
}

function CurrentMark({ inRow }: { inRow: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("ornament absolute bottom-1.5 left-[calc(50%-3.5px)] h-[7px] w-[7px] rotate-45 bg-rail-gold", !inRow && "xl:bottom-2.5")}
    />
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
          <Link href={home} prefetch={prefetchFor(home)}>
            <Logo className="h-7 w-7 text-gold" />
            {signedIn ? "Your games" : "Home"}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <MenuHeading>Games</MenuHeading>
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
                <span className="block text-xs text-muted-foreground">{g.description}</span>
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
        {infoLinks(signedIn).map((link) => (
          <DropdownMenuItem key={link.href} asChild className="cursor-pointer">
            <Link href={link.href} prefetch={prefetchFor(link.href)}>
              {link.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Phones only: the bar's links as a menu, the current one marked with a gold diamond. */
function PhoneMenu({
  links,
  game,
  pathname,
  overviewHref,
}: {
  links: NavLink[];
  game?: Game;
  pathname: string;
  overviewHref?: string;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          data-guide="pages"
          variant="ghost"
          size="icon"
          className={cn("relative h-9 w-9 border border-rail-line after:absolute after:-inset-1 sm:hidden", RAIL_BUTTON, "text-rail-foreground")}
          aria-label={game ? `${game.name} sections` : "Pages"}
        >
          <Menu className="h-5 w-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(18rem,calc(100vw-1rem))]">
        <MenuHeading>{game ? game.name : "Pages"}</MenuHeading>
        {links.map((link) => {
          const current = isCurrentLink(link.href, pathname, overviewHref);
          return (
            <DropdownMenuItem key={link.href} asChild className={cn("cursor-pointer py-2.5", current && "bg-accent font-bold")}>
              <Link href={link.href} prefetch={prefetchFor(link.href)} aria-current={current ? "page" : undefined}>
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
