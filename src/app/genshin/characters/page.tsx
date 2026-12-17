"use client";

import { useMemo, useRef, useState } from "react";
import { NotebookPen, Star, Tag } from "lucide-react";
import ToggleSwitch from "@/components/ToggleSwitch";
import Image from "next/image";
import Link from "next/link";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useRememberedState } from "@/hooks/useRememberedState";
import { useOwnedSince, type OwnedSince as OwnedSinceValue } from "@/hooks/useOwnedSince";
import { formatOwnedDay } from "@/lib/genshin/ownedDates";
import { useAuth } from "@/contexts/AuthContext";
import SignedOutBanner from "@/components/SignedOutBanner";
import CharacterQuickView from "@/components/CharacterQuickView";
import CharacterFilters from "@/components/CharacterFilters";
import CharactersViewSwitch from "@/components/CharactersViewSwitch";
import { NoMatches } from "@/components/FilterChip";
import GenshinShell from "@/components/GenshinShell";
import PageSkeleton from "@/components/PageSkeleton";
import { useFadeAfterLoading } from "@/hooks/useFadeAfterLoading";
import SearchInput from "@/components/SearchInput";
import Segmented from "@/components/Segmented";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatCharacterDisplayName } from "@/lib/utils";
import {
  activeFilterCount,
  buildRoster,
  DEFAULT_ROSTER_CHOICES,
  ownedTags,
  releaseVersion,
  ROSTER_MEMORY_KEYS,
  usableSortOrder,
  withKnownTags,
  type OwnedFilter,
  type SortField,
} from "@/lib/genshin/roster";
import {
  GENSHIN_CHARACTERS,
  rarityEdge,
} from "@/lib/genshinCharacters";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import { COMING_SOON, upcomingCharacters } from "@/lib/genshin/comingSoon";
import type { GoodCharacter } from "@/lib/genshin/types";

/**
 * The two lines under an owned character's name: level and constellation, then
 * Normal Attack / Skill / Burst. The value being sorted by turns bold gold, so the
 * order explains itself.
 */
function BuildLines({ character, sortField }: { character: GoodCharacter; sortField: string }) {
  const { level, constellation, talent } = character;
  const value = (field: SortField, text: string | number) => (
    <span className={cn(sortField === field && "font-bold text-gold")}>{text}</span>
  );
  return (
    <>
      <span
        aria-hidden
        className="mt-1 text-center text-xs leading-snug tabular-nums text-muted-foreground"
      >
        {value("level", `Lv ${level}`)} · {value("constellation", `C${constellation}`)}
        {talent && (
          <>
            <br />
            {value("auto", talent.auto)}/{value("skill", talent.skill)}/{value("burst", talent.burst)}
          </>
        )}
      </span>
      <span className="sr-only">
        , level {level}, constellation {constellation}
        {talent && `, talents: Normal Attack ${talent.auto}, Skill ${talent.skill}, Burst ${talent.burst}`}
      </span>
    </>
  );
}

/**
 * Characters announced for the next update (design "A2" from `.mockups/coming-soon.html`):
 * portrait, name and version only. Not links and not focusable, since they have no page yet.
 */
function ComingSoonStrip() {
  const groups = useMemo(
    () => upcomingCharacters(COMING_SOON, GENSHIN_CHARACTERS.map((c) => c.key)),
    []
  );
  if (groups.length === 0) return null;
  return (
    <>
      {groups.map(({ version, characters }) => (
        <section
          key={version}
          aria-labelledby={`coming-soon-${version}`}
          className="mb-6 border border-dashed border-input p-3"
        >
          <h2 id={`coming-soon-${version}`} className="font-display text-base font-semibold tracking-[0.03em] text-foreground">
            Coming in version {version}
          </h2>
          <p className="mb-2 text-xs text-muted-foreground">
            Announced by HoYoverse. They join the roster when the update is out.
          </p>
          <ul className="flex flex-wrap gap-2 sm:gap-4">
            {characters.map((character) => (
              <li key={character.name} className="flex w-[6.5rem] sm:w-[7.5rem] flex-col items-center p-2">
                <div className="relative h-20 w-20 overflow-hidden rounded-br-[14px] border border-line bg-art sm:h-24 sm:w-24">
                  <Image
                    src={`/character-portraits/${character.iconFile}`}
                    alt=""
                    fill
                    sizes="(min-width: 640px) 96px, 80px"
                    className="object-cover"
                  />
                  <span
                    aria-hidden
                    className="absolute right-1 top-1 rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground"
                  >
                    Soon
                  </span>
                </div>
                <span className="mt-2 w-full text-center text-xs sm:text-sm font-medium leading-tight text-foreground">
                  {character.name}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** The date under a name in the Date owned sort. */
function OwnedDate({ since }: { since: OwnedSinceValue }) {
  const day = formatOwnedDay(since.day);
  return <SortedValue text={day} spoken={`owned since ${day}`} />;
}

/** The value behind a release or date owned sort, in the same gold as the sorted build value. */
function SortedValue({ text, spoken }: { text: string; spoken: string }) {
  return (
    <>
      <span
        aria-hidden
        className="mt-1 text-center text-xs font-bold leading-snug tabular-nums text-gold"
      >
        {text}
      </span>
      <span className="sr-only">, {spoken}</span>
    </>
  );
}

export default function CharactersPage() {
  const { data: genshinData, loading, characterNotes, favorites } = useGenshinData();
  useFadeAfterLoading(loading);
  const { user } = useAuth();
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const [rememberedSort, setSortOrder] = useRememberedState(ROSTER_MEMORY_KEYS.sortOrder, DEFAULT_ROSTER_CHOICES.sortOrder);
  const [rememberedShow, setOwnedFilter] = useRememberedState<OwnedFilter>(
    ROSTER_MEMORY_KEYS.ownedFilter,
    DEFAULT_ROSTER_CHOICES.ownedFilter
  );
  // Favorites are on owned characters, so without an upload (or signed out) a remembered "Favorites" shows everyone.
  const canFavorite = !!user && (genshinData?.characters.length ?? 0) > 0;
  const ownedFilter: OwnedFilter = !canFavorite && rememberedShow === "favorites" ? "all" : rememberedShow;
  const [favoritesFirst, setFavoritesFirst] = useRememberedState(
    ROSTER_MEMORY_KEYS.favoritesFirst,
    DEFAULT_ROSTER_CHOICES.favoritesFirst
  );
  const favoriteKeys = useMemo(() => new Set(favorites), [favorites]);
  // A starred character missing from the latest upload has no tile, so it doesn't count.
  const ownedFavorites = useMemo(
    () => (genshinData?.characters ?? []).filter((c) => favoriteKeys.has(c.key)).length,
    [genshinData, favoriteKeys]
  );
  const [search, setSearch] = useRememberedState(ROSTER_MEMORY_KEYS.search, DEFAULT_ROSTER_CHOICES.search);
  const [rememberedFilters, setFilters] = useRememberedState(ROSTER_MEMORY_KEYS.filters, DEFAULT_ROSTER_CHOICES.filters);
  const tags = useMemo(() => ownedTags(genshinData, characterNotes), [genshinData, characterNotes]);
  // A remembered tag that no character has any more is left out.
  const filters = useMemo(
    () => withKnownTags(rememberedFilters, tags.map(({ tag }) => tag)),
    [rememberedFilters, tags]
  );
  const [quickView, setQuickView] = useState<string | null>(null);
  // The tile that opened the quick view, which gets focus back when it closes.
  const quickViewTile = useRef<HTMLElement | null>(null);
  const rosterGrid = useRef<HTMLDivElement>(null);

  const hasOwned = (genshinData?.characters.length ?? 0) > 0;
  // Date owned needs an upload; without one a remembered Date owned sort falls back to the default.
  const usableSort = usableSortOrder(rememberedSort);
  const sortOrder = usableSort.startsWith("owned-") && !hasOwned ? DEFAULT_ROSTER_CHOICES.sortOrder : usableSort;
  const { since } = useOwnedSince();
  const ownedSince = useMemo(() => new Map([...since].map(([key, s]) => [key, s.t])), [since]);

  const roster = useMemo(
    () =>
      buildRoster(
        genshinData,
        { sortOrder, ownedFilter, search, filters, favoritesFirst },
        { notes: characterNotes, favorites, ownedSince }
      ),
    [genshinData, sortOrder, ownedFilter, search, filters, favoritesFirst, characterNotes, favorites, ownedSince]
  );

  const sortField = sortOrder.split("-")[0];

  if (loading) {
    return <PageSkeleton kind="grid" />;
  }

  return (
    <GenshinShell title="Characters" panel="ground" actions={<CharactersViewSwitch current="Roster" />}>
      {!user && (
        <SignedOutBanner>
          Log in to see which characters you own, with their levels and builds. Until then, every
          character shows grayed out.
        </SignedOutBanner>
      )}
      {/* One order on Characters, Weapons and Artifacts: Show, search, sort, then the page's own switches on the right. */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented
          label="Show"
          value={ownedFilter}
          onChange={setOwnedFilter}
          options={[
            { value: "all", label: "All" },
            { value: "owned", label: "Owned" },
            { value: "unowned", label: "Not owned" },
            // Design "3A" from `.mockups/favorites.html`; favorites need an account.
            ...(canFavorite
              ? [
                  {
                    value: "favorites" as const,
                    label: "Favorites",
                    icon: <Star className="h-3.5 w-3.5 fill-current" aria-hidden />,
                  },
                ]
              : []),
          ]}
        />
        <SearchInput value={search} onChange={setSearch} label="Search characters" />
        {/* For keyboard users only: without it, the first character is 35 Tab stops down the page. */}
        {roster.length > 0 && (
          <a
            href="#roster"
            onClick={(event) => {
              event.preventDefault();
              rosterGrid.current?.querySelector<HTMLElement>("a, button")?.focus();
            }}
            className="sr-only rounded-md bg-primary text-sm font-semibold text-primary-foreground focus:not-sr-only focus:px-3 focus:py-2 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          >
            Skip to characters
          </a>
        )}
        <div className="flex items-center gap-2">
          <label htmlFor="sort-order" className="text-sm font-medium">
            Sort by:
          </label>
          <Select value={sortOrder} onValueChange={setSortOrder}>
            <SelectTrigger id="sort-order" className="w-[13rem] sm:w-[15rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Name (A-Z)</SelectItem>
              <SelectItem value="name-desc">Name (Z-A)</SelectItem>
              <SelectItem value="release-desc">Release (Newest First)</SelectItem>
              <SelectItem value="release-asc">Release (Oldest First)</SelectItem>
              {hasOwned && (
                <>
                  <SelectItem value="owned-desc">Date owned (Newest First)</SelectItem>
                  <SelectItem value="owned-asc">Date owned (Oldest First)</SelectItem>
                </>
              )}
              <SelectItem value="level-desc">Level (High to Low)</SelectItem>
              <SelectItem value="level-asc">Level (Low to High)</SelectItem>
              <SelectItem value="constellation-desc">Constellation (High to Low)</SelectItem>
              <SelectItem value="constellation-asc">Constellation (Low to High)</SelectItem>
              <SelectItem value="auto-desc">Normal Attack (High to Low)</SelectItem>
              <SelectItem value="skill-desc">Elemental Skill (High to Low)</SelectItem>
              <SelectItem value="burst-desc">Elemental Burst (High to Low)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {/* Design "4B": on by default and remembered, shown once there's a favorite to put first. */}
        {ownedFavorites > 0 && (
          <div className="lg:ml-auto">
            <ToggleSwitch checked={favoritesFirst} onChange={setFavoritesFirst}>
              Favorites first
            </ToggleSwitch>
          </div>
        )}
      </div>
      <CharacterFilters filters={filters} onChange={setFilters} tags={tags} />
      <p className="text-sm text-muted-foreground mb-4" aria-live="polite">
        {[
          activeFilterCount(filters) > 0 || ownedFilter !== "all" || search.trim()
            ? `Showing ${roster.length} of ${GENSHIN_CHARACTERS.length} characters.`
            : user && "Grayed-out portraits are characters you don't own yet.",
          genshinData?.characters.length &&
            "Under each name: level, constellation, then Normal Attack / Skill / Burst.",
          sortField === "owned" &&
            "Dates come from the Character Archive, your wishes and uploads; characters without one come last.",
        ]
          .filter(Boolean)
          .join(" ")}
      </p>
      {/* They have no element, weapon or build to match, so they step aside while anything narrows the roster. */}
      {activeFilterCount(filters) === 0 && ownedFilter === "all" && !search.trim() && <ComingSoonStrip />}
      {roster.length === 0 ? (
        <p className="text-sm text-muted-foreground mb-6">
          <NoMatches
            message={
              ownedFilter === "favorites" && ownedFavorites === 0
                ? "No favorites yet. Press the star beside a character's name on their page."
                : "No characters match these filters."
            }
            filters={activeFilterCount(filters) > 0 || ownedFilter !== "all"}
            search={search.trim() !== ""}
            onClear={() => {
              setFilters(DEFAULT_ROSTER_CHOICES.filters);
              setOwnedFilter(DEFAULT_ROSTER_CHOICES.ownedFilter);
              setSearch(DEFAULT_ROSTER_CHOICES.search);
            }}
          />
        </p>
      ) : (
      <div ref={rosterGrid} id="roster" className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-4 justify-items-center">
        {roster.map((character) => {
          const displayName = formatCharacterDisplayName(character.key);
          // Only owned characters have notes and tags (design "3B" from `.mockups/notes-tags.html`).
          const mine = character.owned ? characterNotes[character.owned.key] : undefined;
          const favorite = !!character.owned && favoriteKeys.has(character.owned.key);
          const element = getCharacterDetails(character.key)?.element;
          const elementClass = (element && ELEMENT_CLASS[element]) || "";
          const portrait = (
            <>
              <div
                className={cn(
                  // Codex tiles (B2): the element's glow at night or edge on parchment, a 5★ gold edge.
                  "relative h-20 w-20 overflow-hidden rounded-br-[14px] border sm:h-24 sm:w-24",
                  elementClass,
                  character.owned
                    ? cn(rarityEdge(character.rarity === 5 ? 5 : undefined), elementClass ? "el-glow" : "bg-art", "group-hover:border-gold")
                    : "border-dashed border-input bg-art opacity-40 grayscale"
                )}
              >
                <Image
                  src={
                    imageErrors.has(character.key)
                      ? "/placeholder.svg"
                      : `/character-portraits/${character.iconFile}`
                  }
                  alt=""
                  fill
                  sizes="(min-width: 640px) 96px, 80px"
                  className="object-cover"
                  title={displayName}
                  onError={() =>
                    setImageErrors((prev) => new Set(prev).add(character.key))
                  }
                />
                {character.owned && elementClass && (
                  <span aria-hidden className="ornament el-pip absolute left-1.5 top-1.5" />
                )}
                {favorite && (
                  // Design "2A" from `.mockups/favorites.html`: on a light or dark circle, so it shows on any portrait.
                  <span
                    aria-hidden
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-card text-gold"
                  >
                    <Star className="h-3.5 w-3.5 fill-current" />
                  </span>
                )}
                {mine && (
                  <span
                    aria-hidden
                    className="absolute bottom-1 left-1 flex h-4 w-4 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                  >
                    {/* A tag for tags, a note for a note alone, so the mark never promises tags that aren't there. */}
                    {mine.tags.length > 0 ? (
                      <Tag className="h-2.5 w-2.5" strokeWidth={2.5} />
                    ) : (
                      <NotebookPen className="h-2.5 w-2.5" strokeWidth={2.5} />
                    )}
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "mt-2 w-full text-center text-xs sm:text-sm font-bold leading-tight line-clamp-2",
                  character.owned ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {displayName}
              </span>
              {sortField === "release" && (
                <SortedValue
                  text={`Version ${releaseVersion(character.key)}`}
                  spoken={`released in version ${releaseVersion(character.key)}`}
                />
              )}
              {sortField === "owned" && character.owned && since.get(character.owned.key) && (
                <OwnedDate since={since.get(character.owned.key)!} />
              )}
              {character.owned && <BuildLines character={character.owned} sortField={sortField} />}
              {(mine || favorite) && (
                <span className="sr-only">
                  {favorite && ", favorite"}
                  {mine && mine.tags.length > 0 && `, tags: ${mine.tags.join(", ")}`}
                  {mine?.note && ", has a note"}
                </span>
              )}
            </>
          );

          if (!character.owned) {
            return (
              <button
                key={character.key}
                type="button"
                title={`${displayName} (not owned)`}
                onClick={(event) => {
                  quickViewTile.current = event.currentTarget;
                  setQuickView(character.key);
                }}
                className="press group flex flex-col items-center w-full max-w-[7.5rem] rounded-md p-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {portrait}
              </button>
            );
          }

          return (
            <Link
              key={character.key}
              href={`/genshin/characters/${encodeURIComponent(character.ownedKey)}`}
              title={
                [displayName, favorite && "★ Favorite", mine?.tags.join(", "), mine?.note && "has a note"]
                  .filter(Boolean)
                  .join(" · ")
              }
              className="press group flex flex-col items-center w-full max-w-[7.5rem] rounded-md p-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {portrait}
            </Link>
          );
        })}
      </div>
      )}
      <CharacterQuickView
        characterKey={quickView}
        onClose={() => setQuickView(null)}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          quickViewTile.current?.focus();
        }}
      />
    </GenshinShell>
  );
}
