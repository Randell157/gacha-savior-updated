"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import CharacterAvatar from "@/components/CharacterAvatar";
import { FilterChip, NoMatches } from "@/components/FilterChip";
import GenshinShell from "@/components/GenshinShell";
import PageSkeleton from "@/components/PageSkeleton";
import RarityIcon from "@/components/RarityIcon";
import RequireAuth from "@/components/RequireAuth";
import SearchInput from "@/components/SearchInput";
import SignedOutBanner, { EmptyList } from "@/components/SignedOutBanner";
import { Button } from "@/components/ui/button";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useMaterialBag } from "@/hooks/useMaterialBag";
import { useMaterialCosts } from "@/hooks/useMaterialCosts";
import { cachedCraftChains, craftableUp } from "@/lib/genshin/crafting";
import { useNow } from "@/hooks/useNow";
import { useRememberedState } from "@/hooks/useRememberedState";
import { useWishData } from "@/hooks/useWishData";
import { WEEKDAYS, farmingDay } from "@/lib/genshin/farming";
import {
  byRegion,
  farmingPlace,
  groupMaterials,
  materialUsers,
  searchBag,
  type BagGroup,
  type BagItem,
  type FarmingPlace,
  type MaterialGroupKey,
  type MaterialUsers,
} from "@/lib/genshin/materialBag";
import { materialName } from "@/lib/genshin/materials";
import iconGaps from "@/data/genshin/materialIconGaps.json";
import type { MaterialCosts } from "@/lib/genshin/materialPlanner";
import { uigfTimezone } from "@/lib/genshin/wishes";
import { getWeapon, weaponHref, weaponIcon, weaponName } from "@/lib/genshin/weapons";
import { rarityBackground } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/** Tiles drawn per group before "Show more". */
const PAGE_SIZE = 24;
/** People listed under "Who uses it" before "Show all". */
const USERS_SHOWN = 12;
/** Monday first, as the game's domain list reads; 0 is Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** What the EXP group's items level up, since everything uses them. */
const LEVELING: Record<string, string> = {
  mora: "Every character and weapon levels up with Mora.",
  heroswit: "Every character levels up with EXP books.",
  adventurersexperience: "Every character levels up with EXP books.",
  wanderersadvice: "Every character levels up with EXP books.",
  mysticenhancementore: "Every weapon levels up with enhancement ore.",
  fineenhancementore: "Every weapon levels up with enhancement ore.",
  enhancementore: "Every weapon levels up with enhancement ore.",
};

/** "Monday, Thursday and Sunday" */
const listWords = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** Materials `npm run icons:materials` found no icon for; they show a letter instead. */
const NO_ICON = new Set(iconGaps.ids);

const characterHref = (key: string) => `/genshin/characters/${encodeURIComponent(key)}`;

export default function MaterialsPage() {
  return (
    <Suspense fallback={<PageSkeleton kind="grid" />}>
      <MaterialsRoute />
    </Suspense>
  );
}

/** Quick search opens an item with ?item=<id>; a new one starts the tab afresh on it. */
function MaterialsRoute() {
  const item = useSearchParams().get("item");
  return (
    <RequireAuth skeleton="grid" signedOut={<SignedOutMaterials />}>
      <Materials key={item ?? ""} initialItem={item} />
    </RequireAuth>
  );
}

function SignedOutMaterials() {
  return (
    <GenshinShell title="Materials" panel="ground">
      <SignedOutBanner>Log in to see every material in your bag, who uses it and when to farm it.</SignedOutBanner>
      <EmptyList>Your materials will show up here.</EmptyList>
    </GenshinShell>
  );
}

function Materials({ initialItem }: { initialItem: string | null }) {
  const { data, travelerElement } = useGenshinData();
  const { bag, failed: bagFailed } = useMaterialBag();
  const { costs, failed: costsFailed } = useMaterialCosts();
  const { wishes } = useWishData();
  const now = useNow();
  const offset = wishes?.gameUid ? uigfTimezone(wishes.gameUid) : null;
  const today = farmingDay(now, offset).weekday;

  const [query, setQuery] = useState("");
  const [rememberedGroup, setGroup] = useRememberedState<string>("materials:group", "talent");
  const [selected, setSelected] = useState(initialItem);
  const [limits, setLimits] = useState<Record<string, number>>({});

  const groups = useMemo(() => (data && bag ? groupMaterials(data.materials, bag, materialName, NO_ICON) : []), [data, bag]);
  const users = useMemo(
    () => (data && costs ? materialUsers(costs, data.characters, data.weapons, travelerElement) : null),
    [data, costs, travelerElement]
  );

  // The item quick search linked to (?item=) picks its group and is drawn even
  // past the first page, until the player picks a group themselves.
  const [linkedId, setLinkedId] = useState(selected);
  const linked = linkedId ? groups.find((g) => g.items.some((i) => i.id === linkedId)) : undefined;
  const group = linked?.key ?? (groups.some((g) => g.key === rememberedGroup) ? rememberedGroup : groups[0]?.key);
  const linkedIndex = linked ? linked.items.findIndex((i) => i.id === linkedId) : -1;
  const scrolled = useRef(false);
  useEffect(() => {
    if (!linked || scrolled.current) return;
    scrolled.current = true;
    requestAnimationFrame(() => document.getElementById(`tile-${linkedId}`)?.scrollIntoView({ block: "center" }));
  }, [linked, linkedId]);

  if (!data) {
    return (
      <GenshinShell title="Materials" panel="ground">
        <EmptyList>
          Upload your export on the <Link href="/genshin" className="font-bold text-gold underline underline-offset-2">Overview</Link> to
          see your materials.
        </EmptyList>
      </GenshinShell>
    );
  }
  if (bagFailed) {
    return (
      <GenshinShell title="Materials" panel="ground">
        <EmptyList>Couldn&apos;t load the material list. Reload the page to try again.</EmptyList>
      </GenshinShell>
    );
  }

  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const searching = query.trim() !== "";
  const shown = searching ? searchBag(groups, query) : groups.filter((g) => g.key === group);
  const matches = shown.reduce((n, g) => n + g.items.length, 0);
  const pick = (key: MaterialGroupKey) => {
    setGroup(key);
    setLinkedId(null);
    setLimits({});
  };
  const search = (text: string) => {
    setQuery(text);
    setLinkedId(null);
    setLimits({});
  };
  const limitFor = (key: string) =>
    limits[key] ?? (key === linked?.key && linkedIndex >= PAGE_SIZE ? Math.ceil((linkedIndex + 1) / PAGE_SIZE) * PAGE_SIZE : PAGE_SIZE);

  const grid = (g: BagGroup, items: BagItem[], id: string, limit: number) => (
    <TileGrid
      items={items}
      detailId={`detail-${id}`}
      limit={limit}
      onMore={() => setLimits((l) => ({ ...l, [g.key]: limitFor(g.key) + PAGE_SIZE }))}
      onAll={() => setLimits((l) => ({ ...l, [g.key]: Infinity }))}
      selected={selected}
      onSelect={setSelected}
      costs={costs}
      today={today}
      renderDetail={(item) => (
        <MaterialDetail
          id={`detail-${id}`}
          item={item}
          group={g}
          costs={costs}
          costsFailed={costsFailed}
          users={users?.get(item.id) ?? null}
          usersLoading={!users && !costsFailed}
          today={today}
          onClose={() => {
            setSelected(null);
            document.getElementById(`tile-${item.id}`)?.focus();
          }}
        />
      )}
    />
  );

  return (
    <GenshinShell title="Materials">
      <div className="-mt-1 mb-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <p>{bag ? `${total.toLocaleString()} kinds of item in your upload, grouped like the game's bag.` : "Loading your materials…"}</p>
        {/* The key for the gold diamond on tiles whose domain is open today. */}
        {bag && total > 0 && costs && (
          <p className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="ornament inline-block h-2 w-2 rotate-45 bg-gold" />
            Farmable today ({WEEKDAYS[today]}): its domain is open
          </p>
        )}
      </div>
      {bag && total === 0 ? (
        <EmptyList>Your upload has no materials in it.</EmptyList>
      ) : bag ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SearchInput value={query} onChange={search} label="Search materials" className="sm:w-72" />
            <p role="status" className="text-sm text-muted-foreground">
              {searching ? `${matches.toLocaleString()} ${matches === 1 ? "match" : "matches"}` : ""}
            </p>
          </div>
          {!searching && (
            <div role="group" aria-label="Material groups" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
              {groups.map((g) => (
                <span key={g.key} className="shrink-0">
                  <FilterChip pressed={g.key === group} onClick={() => pick(g.key)}>
                    {g.label}{" "}
                    <span className={cn("font-normal tabular-nums", g.key === group ? "opacity-80" : "text-muted-foreground")}>
                      {g.items.length.toLocaleString()}
                    </span>
                  </FilterChip>
                </span>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              <NoMatches message={`No materials match "${query.trim()}".`} filters={false} search onClear={() => search("")} />
            </p>
          ) : (
            <div className="space-y-8">
              {shown.map((g) => (
                <section key={g.key} aria-labelledby={`group-${g.key}`}>
                  <h2 id={`group-${g.key}`} className="mb-3 section-title">
                    {g.label}{" "}
                    <span className="ml-2 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                      {g.items.length.toLocaleString()}
                    </span>
                  </h2>
                  {(g.key === "talent" || g.key === "weapon") && costs ? (
                    <div className="space-y-5">
                      {byRegion(g.items, costs).map((shelf) => (
                        <div key={shelf.region ?? "none"}>
                          <h3 className="mb-2 text-sm font-bold">
                            {shelf.region ?? "Not from a domain"}
                            {shelf.domains.length > 0 && (
                              <span className="font-normal text-muted-foreground"> · {shelf.domains.join(", ")}</span>
                            )}
                          </h3>
                          {grid(g, shelf.items, `${g.key}-${shelf.region ?? "none"}`, Infinity)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    grid(g, g.items, g.key, limitFor(g.key))
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      ) : null}
    </GenshinShell>
  );
}

/** How many columns a grid has right now, read from its laid-out tracks. */
function useColumns(ref: React.RefObject<HTMLElement | null>) {
  const [columns, setColumns] = useState(4);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setColumns(Math.max(1, getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return columns;
}

/**
 * A group's items as bag tiles (option A from `.mockups/materials-tab.html`):
 * the pressed one's details open in a strip under its row.
 */
function TileGrid({
  items: all,
  detailId,
  limit,
  onMore,
  onAll,
  selected,
  onSelect,
  costs,
  today,
  renderDetail,
}: {
  items: BagItem[];
  detailId: string;
  limit: number;
  onMore: () => void;
  onAll: () => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
  costs: MaterialCosts | null;
  today: number;
  renderDetail: (item: BagItem) => React.ReactNode;
}) {
  const grid = useRef<HTMLUListElement>(null);
  const columns = useColumns(grid);
  const items = all.slice(0, limit);
  const openIndex = items.findIndex((i) => i.id === selected);
  // The detail goes after the last tile of the open one's row.
  const detailAfter = openIndex < 0 ? -1 : Math.min(items.length - 1, (Math.floor(openIndex / columns) + 1) * columns - 1);
  const left = all.length - items.length;

  return (
    <>
      <ul ref={grid} className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))]">
        {items.map((item, index) => {
          const open = item.id === selected;
          const place = costs ? farmingPlace(costs, item.id) : null;
          const openToday = place?.weekdays.includes(today) ?? false;
          return (
            <MaybeWithDetail key={item.id} detail={index === detailAfter ? renderDetail(items[openIndex]) : null}>
              <li>
                <button
                  id={`tile-${item.id}`}
                  type="button"
                  onClick={() => onSelect(open ? null : item.id)}
                  onKeyDown={(e) => {
                    if (open && e.key === "Escape") onSelect(null);
                  }}
                  aria-expanded={open}
                  aria-controls={open ? detailId : undefined}
                  aria-label={`${item.name}, ${item.count.toLocaleString()}${openToday ? ", domain open today" : ""}`}
                  title={item.name}
                  className={cn(
                    "press relative flex w-full flex-col border border-line bg-background text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                    open && "ring-2 ring-gold ring-offset-1 ring-offset-card"
                  )}
                >
                  <TileArt item={item} />
                  <span className="px-0.5 py-1 text-xs font-bold tabular-nums">{shortCount(item.count)}</span>
                  {openToday && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 h-2 w-2 rotate-45 bg-gold ring-2 ring-background"
                    />
                  )}
                </button>
              </li>
            </MaybeWithDetail>
          );
        })}
      </ul>
      {left > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={onMore}>
            Show {Math.min(PAGE_SIZE, left)} more ({left.toLocaleString()} left)
          </Button>
          {left > PAGE_SIZE && (
            <Button variant="outline" onClick={onAll}>
              Show all {all.length.toLocaleString()}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function MaybeWithDetail({ detail, children }: { detail: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {children}
      {detail && <li className="col-span-full">{detail}</li>}
    </>
  );
}

/** The tile's picture: the icon on its rarity's ground, or the name's first letter for items the game data lacks. */
function TileArt({ item }: { item: BagItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={cn("relative block aspect-square rounded-br-[10px]", rarityBackground(item.rarity ?? undefined))}>
      {item.icon && !failed ? (
        <Image
          src={`/material-icons/${item.icon}.webp`}
          alt=""
          fill
          sizes="96px"
          className="object-contain p-1.5"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true" className="absolute inset-[22%] grid place-items-center border border-dashed border-line font-display text-lg text-muted-foreground">
          {item.name.charAt(0)}
        </span>
      )}
    </span>
  );
}

/** 4,821,330 → "4.8M", 15,037 → "15K"; smaller counts in full. */
function shortCount(n: number) {
  if (n >= 1_000_000) return `${(Math.floor(n / 100_000) / 10).toString()}M`;
  if (n >= 10_000) return `${Math.floor(n / 1000)}K`;
  return n.toLocaleString();
}

function MaterialDetail({
  id,
  item,
  group,
  costs,
  costsFailed,
  users,
  usersLoading,
  today,
  onClose,
}: {
  id: string;
  item: BagItem;
  group: BagGroup;
  costs: MaterialCosts | null;
  costsFailed: boolean;
  users: MaterialUsers | null;
  usersLoading: boolean;
  today: number;
  onClose: () => void;
}) {
  const place = costs ? farmingPlace(costs, item.id) : null;
  return (
    <div
      id={id}
      role="region"
      aria-label={item.name}
      className="my-2 border border-gold bg-card p-4 text-left"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="flex items-start gap-3">
        <RarityIcon src={item.icon ? `/material-icons/${item.icon}.webp` : null} rarity={item.rarity ?? undefined} size={56} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-tight">{item.name}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {item.known ? group.label : "Not in the game data"}
            {item.rarity ? (
              <>
                {" · "}
                <span aria-hidden="true">{"★".repeat(item.rarity)}</span>
                <span className="sr-only">{item.rarity} stars</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="text-right">
          <span className="block font-display text-2xl font-semibold leading-none tabular-nums text-gold">{item.count.toLocaleString()}</span>
          <span className="text-xs text-muted-foreground">in your bag</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${item.name}`}
          className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {costs && <CraftUp item={item} costs={costs} />}

      {place ? (
        <FarmingDays place={place} today={today} />
      ) : costs && (group.key === "talent" || group.key === "weapon") ? (
        <DetailSection title="Where and when">
          <p className="text-sm text-muted-foreground">Not from a domain.</p>
        </DetailSection>
      ) : null}

      <WhoUsesIt item={item} users={users} loading={usersLoading} failed={costsFailed} />
    </div>
  );
}

/**
 * What this material can be crafted into at the Alchemy bench right now, from
 * the bag alone (option 2, `.mockups/crafting.html`: in the details, not on the tiles).
 */
function CraftUp({ item, costs }: { item: BagItem; costs: MaterialCosts }) {
  const up = craftableUp({ [item.id]: item.count }, cachedCraftChains(costs)).get(item.id);
  if (!up) return null;
  const into = costs.materials.find(([key]) => key === up.into)?.[1] ?? up.into;
  return (
    <div className="mt-4 border-l-[3px] border-gold bg-accent px-3 py-2 text-sm">
      <p>
        Craft up: <span className="font-bold text-gold">{up.count.toLocaleString()} {into}</span> from{" "}
        {(up.count * up.per).toLocaleString()} of these ({up.per} each)
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">At the Alchemy bench. Your plans may still need some of these.</p>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}

function FarmingDays({ place, today }: { place: FarmingPlace; today: number }) {
  const openToday = place.weekdays.includes(today);
  const next = WEEK.map((_, i) => (today + 1 + i) % 7).find((d) => place.weekdays.includes(d));
  return (
    <DetailSection title="Where and when">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span>
          {place.domain}, {place.region}
        </span>
        <span className="flex gap-1" aria-hidden="true">
          {WEEK.map((d) => (
            <span
              key={d}
              className={cn(
                "border px-1.5 text-xs font-bold",
                !place.weekdays.includes(d)
                  ? "border-line text-muted-foreground"
                  : d === today
                    ? "border-gold bg-gold text-card"
                    : "border-gold text-gold"
              )}
            >
              {WEEKDAYS[d].slice(0, 3)}
            </span>
          ))}
        </span>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">
        <span className="sr-only">Open on {listWords(WEEK.filter((d) => place.weekdays.includes(d)).map((d) => WEEKDAYS[d]))}. </span>
        {openToday ? "Open today." : next !== undefined ? `Not open today; next on ${WEEKDAYS[next]}.` : null}
      </p>
    </DetailSection>
  );
}

function WhoUsesIt({
  item,
  users,
  loading,
  failed,
}: {
  item: BagItem;
  users: MaterialUsers | null;
  loading: boolean;
  failed: boolean;
}) {
  const leveling = LEVELING[item.id];
  let body: React.ReactNode;
  if (leveling) body = <p className="text-sm text-muted-foreground">{leveling}</p>;
  else if (failed) body = <p className="text-sm text-muted-foreground">Couldn&apos;t load who uses it. Reload the page to try again.</p>;
  else if (loading) body = <p className="text-sm text-muted-foreground">Loading…</p>;
  else if (!users) body = <p className="text-sm text-muted-foreground">None of your characters or weapons use this.</p>;
  else
    return (
      <>
        {users.characters.length > 0 && (
          <UserList
            title={`Characters (${users.characters.length})`}
            keys={[...users.characters].sort((a, b) => formatCharacterDisplayName(a).localeCompare(formatCharacterDisplayName(b)))}
            render={(key) => (
              <Link href={characterHref(key)} className="group flex items-center gap-2 text-sm">
                <CharacterAvatar characterKey={key} size={28} />
                <span className="group-hover:underline">{formatCharacterDisplayName(key)}</span>
              </Link>
            )}
          />
        )}
        {users.weapons.length > 0 && (
          <UserList
            title={`Weapons (${users.weapons.length})`}
            keys={[...users.weapons].sort(
              (a, b) => (getWeapon(b)?.rarity ?? 0) - (getWeapon(a)?.rarity ?? 0) || weaponName(a).localeCompare(weaponName(b))
            )}
            render={(key) => (
              <Link href={weaponHref(key)} className="group flex items-center gap-2 text-sm">
                <RarityIcon src={weaponIcon(key)} rarity={getWeapon(key)?.rarity} size={28} />
                <span className="group-hover:underline">{weaponName(key)}</span>
              </Link>
            )}
          />
        )}
      </>
    );
  return <DetailSection title="Who uses it">{body}</DetailSection>;
}

function UserList({ title, keys, render }: { title: string; keys: string[]; render: (key: string) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? keys : keys.slice(0, USERS_SHOWN);
  return (
    <DetailSection title={title}>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {shown.map((key) => (
          <li key={key}>{render(key)}</li>
        ))}
      </ul>
      {keys.length > USERS_SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-sm font-bold text-gold hover:underline underline-offset-2">
          {all ? "Show fewer" : `Show all ${keys.length}`}
        </button>
      )}
    </DetailSection>
  );
}
