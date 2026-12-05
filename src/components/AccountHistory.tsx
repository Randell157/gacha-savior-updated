"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, LayoutGrid, List } from "lucide-react";
import RarityIcon from "@/components/RarityIcon";
import Segmented from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import { formatValue } from "@/components/TimelineChart";
import { useRememberedState } from "@/hooks/useRememberedState";
import {
  accountHistory,
  byMonth,
  countsToward,
  monthRows,
  ownedOverTime,
  type HistoryEntry,
  type HistoryMetric,
  type UndatedItem,
} from "@/lib/genshin/accountHistory";
import { datesForOwned, type OwnedDates } from "@/lib/genshin/ownedDates";
import { hasObtainedOrder } from "@/lib/genshin/roster";
import { axisTicks, type TimelinePoint } from "@/lib/genshin/timeline";
import type { GenshinData } from "@/lib/genshin/types";
import { getWeapon, weaponHref, weaponIcon, weaponName } from "@/lib/genshin/weapons";
import { POOLS, uigfTimezone, type Pull } from "@/lib/genshin/wishes";
import { getCharacterPortrait, getCharacterRarity } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

// The Timeline tab's "Your account" view (Phase 9 step 6, picks A and 1 from
// .mockups/account-history.html): three tiles picking what the chart counts,
// the chart as steps on the day each was got, then month by month, newest first,
// and what has no date. The dates come from `accountHistory`. Month by month
// shows as a list or a grid of portraits (pick A, icon + word, X from
// .mockups/account-history-grid.html).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Months shown at a time, and rows of the "No date" list */
const PAGE = 6;
const UNDATED_PAGE = 24;
const link = "font-bold text-gold underline underline-offset-2";

const parts = (day: string) => day.split("-").map(Number) as [number, number, number];
/** "Mar 4" */
const shortDay = (day: string) => `${MONTHS[parts(day)[1] - 1]} ${parts(day)[2]}`;
/** "Mar 4, 2025" */
const fullDay = (day: string) => `${shortDay(day)}, ${parts(day)[0]}`;
/** "Mar 2025" */
const monthOf = (day: string) => `${MONTHS[parts(day)[1] - 1]} ${parts(day)[0]}`;

const METRICS: { key: HistoryMetric; label: string }[] = [
  { key: "characters", label: "Characters" },
  { key: "fiveStarCharacters", label: "5★ characters" },
  { key: "weapons", label: "4★ and 5★ weapons" },
];

type Kind = "all" | "character" | "weapon";
type Layout = "list" | "grid";
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-2.5 gap-y-3.5";

export default function AccountHistory({
  data,
  ownedDates,
  timeline,
  pulls,
  gameUid,
  wishesLoading,
  now,
}: {
  data: GenshinData;
  ownedDates: OwnedDates;
  timeline: TimelinePoint[];
  pulls: Pull[];
  gameUid: string | null;
  wishesLoading: boolean;
  now: Date;
}) {
  const [metric, setMetric] = useRememberedState<HistoryMetric>("timeline:historyMetric", "characters");
  const [kind, setKind] = useRememberedState<Kind>("timeline:historyKind", "all");
  const [layout, setLayout] = useRememberedState<Layout>("timeline:historyLayout", "list");
  const [shown, setShown] = useState(PAGE);
  const [showUndated, setShowUndated] = useState(false);
  const [undatedShown, setUndatedShown] = useState(UNDATED_PAGE);
  const placeByOrder = hasObtainedOrder(data);

  const history = useMemo(
    () =>
      accountHistory({
        pulls,
        serverOffset: gameUid ? uigfTimezone(gameUid) : null,
        characters: data.characters.map((c) => ({
          key: c.key,
          constellation: c.constellation,
        })),
        weapons: data.weapons.map((w) => w.key),
        placeByOrder,
        points: timeline,
        characterRarity: getCharacterRarity,
        weaponRarity: (key) => getWeapon(key)?.rarity,
        archiveDates: datesForOwned(ownedDates, data.characters.map((c) => c.key)),
      }),
    [pulls, gameUid, data, placeByOrder, timeline, ownedDates]
  );

  const ownedCharacters = useMemo(() => new Set(data.characters.map((c) => c.key)), [data]);
  const totals: Record<HistoryMetric, number> = useMemo(() => {
    const weapons = new Set(data.weapons.filter((w) => (getWeapon(w.key)?.rarity ?? 0) >= 4).map((w) => w.key));
    return {
      characters: data.characters.length,
      fiveStarCharacters: data.characters.filter((c) => getCharacterRarity(c.key) === 5).length,
      weapons: weapons.size,
    };
  }, [data]);
  const undatedOf = (m: HistoryMetric) =>
    history.undated.filter((u) =>
      m === "weapons" ? u.kind === "weapon" : u.kind === "character" && !u.onlyConstellations && (m === "characters" || u.rarity === 5)
    ).length;

  const chosen = METRICS.find((m) => m.key === metric) ?? METRICS[0];
  const listed = history.entries.filter((e) => kind === "all" || e.kind === kind);
  const months = byMonth(listed);
  const undated = history.undated.filter((u) => kind === "all" || u.kind === kind);
  const placed = history.entries.filter((e) => e.how.type === "placed").length;
  const archived = history.entries.filter((e) => e.how.type === "archive").length;
  // Archive days can date every character, but weapons and constellations need wishes:
  // the note stays until there's a wish history, unless the archive dated everything there is.
  const noWishes = !wishesLoading && pulls.length === 0 && (archived === 0 || history.undated.length > 0);

  return (
    <>
      {noWishes && (
        <p className="mb-4 border border-dashed border-line bg-background px-3.5 py-2.5 text-sm text-ink-2">
          <b className="font-bold">Import your wish history to see when you got each character.</b> Every wish has its date: import a UIGF or
          paimon.moe file on the{" "}
          <Link href="/genshin/wishes" className={link}>
            Wishes
          </Link>{" "}
          tab. Until then, anything new in your next uploads is listed here on the day you upload it.
        </p>
      )}

      {history.entries.length > 0 && (
        <>
          <div role="group" aria-label="Number to show" className="mb-4 grid grid-cols-3 gap-1.5 sm:gap-2">
            {METRICS.map((m) => {
              const on = m.key === chosen.key;
              const missing = undatedOf(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMetric(m.key)}
                  className={cn(
                    "flex flex-col gap-0.5 border px-2.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3",
                    on ? "border-gold bg-card shadow-[inset_0_-3px_0_hsl(var(--gold))]" : "border-line bg-background hover:bg-card"
                  )}
                >
                  <span className="text-xs font-bold text-muted-foreground">{m.label}</span>
                  <span className={cn("font-display text-lg leading-tight sm:text-[22px]", on ? "text-gold" : "text-foreground")}>
                    {formatValue(totals[m.key], 0)}
                  </span>
                  <span className="text-xs text-muted-foreground">{missing ? `${missing} without a date` : "All dated"}</span>
                </button>
              );
            })}
          </div>

          <div className="-mx-3 sm:mx-0">
            <HistoryChart entries={history.entries} metric={chosen} now={now} />
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-[3px] w-3 bg-gold" />
              {chosen.label} owned, going up on the day you got each one
            </span>
            {placed > 0 && metric !== "weapons" && <span>{placed} placed by your upload order, so their dates are about right</span>}
            {undatedOf(chosen.key) > 0 && <span>{undatedOf(chosen.key)} with no date aren&apos;t counted</span>}
          </p>
        </>
      )}

      {(history.entries.length > 0 || undated.length > 0) && (
        <>
          <h2 className="section-title mb-3 mt-7">
            Month by month{" "}
            <small className="ml-1 font-sans text-[13px] font-semibold normal-case tracking-normal text-muted-foreground">newest first</small>
          </h2>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Everything"],
                  ["character", "Characters"],
                  ["weapon", "Weapons"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={kind === value}
                  onClick={() => {
                    setKind(value);
                    setShown(PAGE);
                    setUndatedShown(UNDATED_PAGE);
                  }}
                  className={cn(
                    "press border px-3 py-1.5 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    kind === value ? "border-foreground bg-foreground text-background" : "border-line bg-background text-ink-2 hover:bg-card"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Segmented
              label="Layout"
              value={layout}
              onChange={setLayout}
              options={[
                {
                  value: "list",
                  label: "List",
                  icon: <List className="size-4" aria-hidden="true" />,
                },
                {
                  value: "grid",
                  label: "Grid",
                  icon: <LayoutGrid className="size-4" aria-hidden="true" />,
                },
              ]}
            />
          </div>

          {months.length === 0 && (
            <p className="mt-4 text-sm text-ink-2">
              Nothing here has a date yet
              {kind === "weapon" ? " among your weapons" : kind === "character" ? " among your characters" : ""}.
            </p>
          )}
          {months.slice(0, shown).map(({ month, entries }) => {
            const [y, m] = month.split("-").map(Number);
            // Each character once, however many constellations they got that month.
            const characters = new Set(entries.filter((e) => e.kind === "character").map((e) => e.key)).size;
            const weapons = entries.filter((e) => e.kind === "weapon").length;
            return (
              <section key={month} aria-labelledby={`month-${month}`} className="mt-5">
                <div className="mb-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line/60 pb-1.5">
                  <h3 id={`month-${month}`} className="font-display text-[17px] font-semibold">
                    {MONTH_NAMES[m - 1]} {y}
                  </h3>
                  <small className="text-[13px] text-muted-foreground">
                    {[
                      characters ? `${characters} character${characters === 1 ? "" : "s"}` : "",
                      weapons ? `${weapons} weapon${weapons === 1 ? "" : "s"}` : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </small>
                </div>
                {layout === "grid" ? (
                  <ul className={cn(GRID, "mt-2.5")}>
                    {monthRows(entries).map((row) => {
                      const group = row.type === "one" ? [row.entry] : row.entries;
                      return (
                        <GridCell
                          key={row.type === "one" ? row.entry.id : `${month}-${row.key}`}
                          entries={group}
                          owned={group[0].kind === "character" && ownedCharacters.has(group[0].key)}
                          firstCharacterWish={history.firstCharacterWish}
                        />
                      );
                    })}
                  </ul>
                ) : (
                  <ul>
                    {monthRows(entries).map((row) =>
                      row.type === "one" ? (
                        <EntryRow
                          key={row.entry.id}
                          entry={row.entry}
                          owned={ownedCharacters.has(row.entry.key)}
                          firstCharacterWish={history.firstCharacterWish}
                        />
                      ) : (
                        <GroupRow
                          key={`${month}-${row.key}`}
                          id={`${month}-${row.key}`}
                          entries={row.entries}
                          owned={ownedCharacters.has(row.key)}
                          firstCharacterWish={history.firstCharacterWish}
                        />
                      )
                    )}
                  </ul>
                )}
              </section>
            );
          })}
          {months.length > shown && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE)}>
                Show {Math.min(PAGE, months.length - shown)} more month
                {Math.min(PAGE, months.length - shown) === 1 ? "" : "s"}
              </Button>
              {months.length - shown > PAGE && (
                <Button variant="outline" size="sm" onClick={() => setShown(months.length)}>
                  Show all {months.length}
                </Button>
              )}
            </div>
          )}

          {undated.length > 0 && (
            <section aria-labelledby="no-date" className="mt-6 border border-dashed border-line bg-background px-3.5 py-3">
              <h3 id="no-date" className="font-display text-[17px] font-semibold">
                No date ({undated.length})
              </h3>
              <p className="mb-2 mt-1 text-sm text-ink-2">{undatedText(undated, placeByOrder, pulls.length > 0)}</p>
              {showUndated && (
                <>
                  <ul id="no-date-list" className={cn("mb-2", layout === "grid" && cn(GRID, "mb-3 mt-3"))}>
                    {undated
                      .slice(0, undatedShown)
                      .map((u) =>
                        layout === "grid" ? <UndatedCell key={`${u.kind}-${u.key}`} item={u} /> : <UndatedRow key={`${u.kind}-${u.key}`} item={u} />
                      )}
                  </ul>
                  {undated.length > undatedShown && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => setUndatedShown((n) => n + UNDATED_PAGE)}>
                        Show {Math.min(UNDATED_PAGE, undated.length - undatedShown)} more
                      </Button>
                      {undated.length - undatedShown > UNDATED_PAGE && (
                        <Button variant="outline" size="sm" onClick={() => setUndatedShown(undated.length)}>
                          Show all {undated.length}
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
              <button
                type="button"
                aria-expanded={showUndated}
                aria-controls={showUndated ? "no-date-list" : undefined}
                onClick={() => setShowUndated((v) => !v)}
                className="text-[13px] font-bold text-gold underline underline-offset-[3px]"
              >
                {showUndated ? "Hide them" : "Show them"}
              </button>
            </section>
          )}

          <p className="mt-4 text-[13px] text-muted-foreground">{sourcesText(history.firstWish, history.lastWish, placeByOrder && placed > 0, archived)}</p>
        </>
      )}
    </>
  );
}

function undatedText(undated: UndatedItem[], placeByOrder: boolean, hasWishes: boolean) {
  const characters = undated.some((u) => u.kind === "character" && !u.onlyConstellations);
  const constellations = undated.some((u) => u.constellations);
  const weapons = undated.some((u) => u.kind === "weapon");
  const why = [
    characters && !hasWishes
      ? "These characters have no date from the Character Archive, and without a wish history they can't be dated otherwise."
      : "",
    characters && hasWishes && !placeByOrder
      ? "These characters aren't in your wish history, and your upload lists characters in the game's own order, so they can't be placed."
      : "",
    characters && hasWishes && placeByOrder
      ? "These characters aren't in your wish history, and nothing near them in your upload's order has a date."
      : "",
    constellations ? "Some constellations aren't in your wish history: ones bought in the shop, free ones from events, and ones from before it starts." : "",
    weapons ? "Crafted, shop and event weapons aren't in your wish history." : "",
  ].filter(Boolean);
  return `${why.join(" ")} Anything new in your next uploads gets the day you upload it.`;
}

function sourcesText(firstWish: string | null, lastWish: string | null, placed: boolean, archived: number) {
  const from = [
    archived ? `the Character Archive (${archived} character${archived === 1 ? "" : "s"})` : "",
    firstWish && lastWish ? `your wish history (${monthOf(firstWish)} to ${monthOf(lastWish)})` : "",
    placed ? "your Irminsul upload's order" : "",
    "what each upload since version 1.4 added",
  ].filter(Boolean);
  const last = from.pop();
  return `Dates come from ${from.length ? `${from.join(", ")}, and ${last}` : last}.`;
}

function poolLabel(entry: HistoryEntry) {
  const how = entry.how;
  if (how.type !== "wish") return "";
  const label = POOLS.find((p) => p.pool === how.pool)?.label;
  if (!label) return "Wish";
  return /wish$/i.test(label) ? label : `${label} wish`;
}

function whenText(entry: HistoryEntry, firstCharacterWish: string | null) {
  const how = entry.how;
  if (how.type !== "placed") return shortDay(entry.day);
  const { after, before } = how;
  if (after && before) {
    const [ay, am, ad] = parts(after);
    const [by, bm, bd] = parts(before);
    if (after === before) return `around ${shortDay(after)}`;
    if (ay === by && am === bm) return `between ${MONTHS[am - 1]} ${ad} and ${bd}`;
    if (ay === by) return `between ${MONTHS[am - 1]} and ${MONTHS[bm - 1]}`;
    return `between ${monthOf(after)} and ${monthOf(before)}`;
  }
  if (before) return before === firstCharacterWish ? "before your first wish" : `before ${fullDay(before)}`;
  return `after ${fullDay(after!)}`;
}

/** An entry's name, link (characters only when owned), icon and how it was got */
function entryInfo(entry: HistoryEntry, owned: boolean) {
  const isCharacter = entry.kind === "character";
  const name = isCharacter
    ? formatCharacterDisplayName(entry.key)
    : getWeapon(entry.key)
      ? weaponName(entry.key)
      : (entry.name ?? weaponName(entry.key));
  const href = isCharacter
    ? owned
      ? `/genshin/characters/${encodeURIComponent(entry.key)}`
      : null
    : getWeapon(entry.key)
      ? weaponHref(entry.key)
      : null;
  const icon = isCharacter ? getCharacterPortrait(entry.key) : weaponIcon(entry.key);
  const about = entry.how.type === "placed";
  const what = `${entry.rarity}★ ${isCharacter ? "character" : "weapon"}`;
  const archive = entry.how.type === "archive";
  const how =
    archive
      ? `${what} · Character Archive`
      : entry.how.type === "wish"
      ? `${entry.constellation ? "Constellation" : what} · ${poolLabel(entry)}`
      : entry.how.type === "upload"
        ? `${entry.constellation ? "Constellation" : what} · first seen in your ${shortDay(entry.day)} upload`
        : `${what} · placed by your upload order`;
  return { name, href, icon, about, how, what, archive };
}

/** How it was got, with a book before "Character Archive" */
function HowText({ how, what, archive }: { how: string; what: string; archive: boolean }) {
  if (!archive) return <>{how}</>;
  return (
    <>
      {what} ·{" "}
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Character Archive
      </span>
    </>
  );
}

/** A character's entries in one month (newest first): the "C3–C6" badge, how they came and the days */
function groupInfo(entries: HistoryEntry[], firstCharacterWish: string | null) {
  const first = entries[entries.length - 1];
  const cons = entries
    .map((e) => e.constellation)
    .filter((c) => c > 0)
    .sort((a, b) => a - b);
  const got = entries.some((e) => e.constellation === 0);
  const badge = cons.length === 0 ? null : cons.length === 1 ? `C${cons[0]}` : `C${cons[0]}–C${cons[cons.length - 1]}`;
  // An archive day has no banner, so only the wishes say which one.
  const pools = new Set(entries.filter((e) => e.how.type === "wish").map((e) => poolLabel(e)));
  const what = `${first.rarity}★ character`;
  const consText = `${cons.length} constellation${cons.length === 1 ? "" : "s"}`;
  const how = [got ? `${what}, then ${consText}` : consText, pools.size === 1 && !pools.has("") ? [...pools][0] : ""].filter(Boolean).join(" · ");
  const days = entries.map((e) => e.day).sort();
  const when = days[0] === days[days.length - 1] ? whenText(first, firstCharacterWish) : `${shortDay(days[0])}–${parts(days[days.length - 1])[2]}`;
  return { first, badge, how, when };
}

function NameLink({ name, href }: { name: string; href: string | null }) {
  return href ? (
    <Link href={href} className="hover:underline">
      {name}
    </Link>
  ) : (
    <>{name}</>
  );
}

function EntryRow({ entry, owned, firstCharacterWish }: { entry: HistoryEntry; owned: boolean; firstCharacterWish: string | null }) {
  const { name, href, icon, about, how, what, archive } = entryInfo(entry, owned);
  return (
    <li className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 border-b border-line/25 py-2 sm:grid-cols-[44px_minmax(0,1fr)_auto]">
      <div className="row-span-2 sm:row-span-1">
        <RarityIcon src={icon} rarity={entry.rarity} size={44} dashed={about} />
      </div>
      <div className="min-w-0">
        <div className="font-bold">
          {href ? (
            <Link href={href} className="hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
          {entry.constellation > 0 && (
            <span className="ml-1.5 inline-block border border-line px-1.5 align-[2px] text-[11px] font-bold text-ink-2">C{entry.constellation}</span>
          )}
        </div>
        <div className="text-[13px] text-muted-foreground">
          <HowText how={how} what={what} archive={archive} />
        </div>
      </div>
      <div className={cn("whitespace-nowrap text-[13px] tabular-nums sm:text-right", about ? "italic text-muted-foreground" : "text-ink-2")}>
        {whenText(entry, firstCharacterWish)}
      </div>
    </li>
  );
}

/**
 * A character with several entries in one month (getting them and
 * constellations, or several constellations) as one row, "C3–C6", with a
 * toggle that lists each one. `entries` are newest first.
 */
function GroupRow({
  id,
  entries,
  owned,
  firstCharacterWish,
}: {
  id: string;
  entries: HistoryEntry[];
  owned: boolean;
  firstCharacterWish: string | null;
}) {
  const [open, setOpen] = useState(false);
  const { first, badge, how, when } = groupInfo(entries, firstCharacterWish);
  const key = first.key;
  const name = formatCharacterDisplayName(key);
  const listId = `group-${id}`;
  return (
    <li className="border-b border-line/25">
      <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 py-2 sm:grid-cols-[44px_minmax(0,1fr)_auto]">
        <div className="row-span-3 sm:row-span-1">
          <RarityIcon src={getCharacterPortrait(key)} rarity={first.rarity} size={44} dashed={first.how.type === "placed"} />
        </div>
        <div className="min-w-0">
          <div className="font-bold">
            {owned ? (
              <Link href={`/genshin/characters/${encodeURIComponent(key)}`} className="hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
            {badge && <span className="ml-1.5 inline-block border border-line px-1.5 align-[2px] text-[11px] font-bold text-ink-2">{badge}</span>}
          </div>
          <div className="text-[13px] text-muted-foreground">{how}</div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            onClick={() => setOpen((v) => !v)}
            className="mt-0.5 text-[13px] font-bold text-gold underline underline-offset-[3px]"
          >
            {open ? "Hide them" : `Show all ${entries.length}`}
            <span className="sr-only"> for {name}</span>
          </button>
        </div>
        <div className="whitespace-nowrap text-[13px] tabular-nums text-ink-2 sm:text-right">{when}</div>
      </div>
      {open && (
        <ul id={listId} className="mb-2 ml-[22px] border-l border-line/60 pl-4 sm:ml-[22px]">
          {entries.map((e) => (
            <EntryRow key={e.id} entry={e} owned={owned} firstCharacterWish={firstCharacterWish} />
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * One grid tile: the portrait, its name and the day. A character's several
 * entries in a month share a tile, with stacked edges behind the portrait and
 * the "C3–C6" badge; how they came is there for screen readers.
 */
function GridCell({ entries, owned, firstCharacterWish }: { entries: HistoryEntry[]; owned: boolean; firstCharacterWish: string | null }) {
  const single = entries.length === 1;
  const entry = entries[0];
  const { name, href, icon, about, how: oneHow } = entryInfo(entry, owned);
  const group = single ? null : groupInfo(entries, firstCharacterWish);
  const badge = group ? group.badge : entry.constellation > 0 ? `C${entry.constellation}` : null;
  const when = group ? group.when : whenText(entry, firstCharacterWish);
  const dashed = (group ? group.first : entry).how.type === "placed";
  return (
    <li className="min-w-0 text-center">
      <div className="relative mx-auto mb-1 size-[72px]">
        {!single && (
          <>
            <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 -translate-y-1.5 rounded-br-[14px] border border-line/70 bg-card" />
            <span aria-hidden="true" className="absolute inset-0 translate-x-[3px] -translate-y-[3px] rounded-br-[14px] border border-line bg-card" />
          </>
        )}
        <div className="relative">
          <RarityIcon src={icon} rarity={entry.rarity} size={72} dashed={dashed} />
        </div>
        {badge && <span className="absolute -bottom-1 -right-1.5 bg-foreground px-1.5 text-[11px] font-bold text-background">{badge}</span>}
      </div>
      <div className="text-[13px] font-bold leading-tight [overflow-wrap:anywhere]">
        <NameLink name={name} href={href} />
      </div>
      <div className="sr-only">{group ? group.how : oneHow}</div>
      <div className={cn("text-xs tabular-nums", about && single ? "italic text-muted-foreground" : "text-ink-2")}>{when}</div>
    </li>
  );
}

function UndatedCell({ item }: { item: UndatedItem }) {
  const isCharacter = item.kind === "character";
  const name = isCharacter ? formatCharacterDisplayName(item.key) : weaponName(item.key);
  const href = isCharacter ? `/genshin/characters/${encodeURIComponent(item.key)}` : getWeapon(item.key) ? weaponHref(item.key) : null;
  return (
    <li className="min-w-0 text-center">
      <div className="relative mx-auto mb-1 w-fit">
        <RarityIcon src={isCharacter ? getCharacterPortrait(item.key) : weaponIcon(item.key)} rarity={item.rarity} size={72} />
        {item.constellations && (
          <span className="absolute -bottom-1 -right-1.5 bg-foreground px-1.5 text-[11px] font-bold text-background">{consBadge(item.constellations)}</span>
        )}
      </div>
      <div className="text-[13px] font-bold leading-tight [overflow-wrap:anywhere]">
        <NameLink name={name} href={href} />
      </div>
      <div className="sr-only">{undatedWhat(item)}</div>
      <div className="text-xs italic text-muted-foreground">No date</div>
    </li>
  );
}

function UndatedRow({ item }: { item: UndatedItem }) {
  const isCharacter = item.kind === "character";
  const name = isCharacter ? formatCharacterDisplayName(item.key) : weaponName(item.key);
  const href = isCharacter ? `/genshin/characters/${encodeURIComponent(item.key)}` : getWeapon(item.key) ? weaponHref(item.key) : null;
  return (
    <li className="flex items-center gap-3 border-b border-line/25 py-2">
      <RarityIcon src={isCharacter ? getCharacterPortrait(item.key) : weaponIcon(item.key)} rarity={item.rarity} size={44} />
      <div className="min-w-0">
        <div className="font-bold">
          {href ? (
            <Link href={href} className="hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
          {item.constellations && (
            <span className="ml-1.5 inline-block border border-line px-1.5 align-[2px] text-[11px] font-bold text-ink-2">{consBadge(item.constellations)}</span>
          )}
        </div>
        <div className="text-[13px] text-muted-foreground">
          {undatedWhat(item)} · {item.onlyConstellations ? "not in your wish history, no date" : "no date"}
        </div>
      </div>
    </li>
  );
}

/** "C2–C3", or "C2" for one */
const consBadge = (c: { from: number; to: number }) => (c.from === c.to ? `C${c.from}` : `C${c.from}–C${c.to}`);

/** What an undated item is: "5★ character", or "2 constellations" when the character has a date */
function undatedWhat(item: UndatedItem) {
  if (item.onlyConstellations && item.constellations) {
    const n = item.constellations.to - item.constellations.from + 1;
    return `${n} constellation${n === 1 ? "" : "s"}`;
  }
  return `${item.rarity}★ ${item.kind === "character" ? "character" : "weapon"}`;
}

/** The chosen number as steps on the day each was got, running on to today. Every one is in the list below. */
function HistoryChart({ entries, metric, now }: { entries: HistoryEntry[]; metric: { key: HistoryMetric; label: string }; now: Date }) {
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const steps = ownedOverTime(entries, metric.key);
  const narrow = width < 560;
  const height = narrow ? 190 : 230;
  const L = narrow ? 10 : 40,
    R = narrow ? 10 : 12,
    T = narrow ? 20 : 10,
    B = 24;
  const first = entries.length ? entries[0].t : now.getTime();
  const t1 = Math.max(now.getTime(), entries.length ? entries[entries.length - 1].t : 0);
  // A little room before the first one, but never before the game's first day (Sep 27, 2020, the
  // Americas' launch day), so a day-one account's line rises at the left edge with no empty months.
  const gameStart = new Date(2020, 8, 27).getTime();
  const t0 = Math.max(Math.min(first, gameStart), first - Math.max(864e5, (t1 - first) * 0.03));
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (width - L - R);
  const yb = height - B;
  const top = steps.length ? steps[steps.length - 1].v : 0;
  const axis = axisTicks(0, Math.max(top, 1), narrow ? 3 : 4, 0);
  const y = (v: number) => T + (1 - (v - axis.from) / (axis.to - axis.from)) * (yb - T);

  const months = (t1 - t0) / (30.44 * 864e5);
  const monthStep = [1, 2, 3, 4, 6, 12].find((k) => k * ((width - L - R) / months) >= 44) ?? 12;
  const xTicks: { t: number; label: string }[] = [];
  const start = new Date(t0);
  for (let d = new Date(start.getFullYear(), start.getMonth() + 1, 1); d.getTime() <= t1; d.setMonth(d.getMonth() + 1)) {
    const m = d.getMonth();
    if (monthStep === 12 ? m !== 0 : m % monthStep !== 0) continue;
    const xx = x(d.getTime());
    if (xx < L + 10 || xx > width - R - 10) continue;
    xTicks.push({
      t: d.getTime(),
      label: m === 0 ? String(d.getFullYear()) : MONTHS[m],
    });
  }

  let line = `M${x(t0)},${y(0)}`;
  for (const s of steps) line += ` H${x(s.t)} V${y(s.v)}`;
  line += ` H${x(t1)}`;
  const area = `${line} V${yb} H${x(t0)} Z`;
  const firstDay = entries.find((e) => countsToward(e, metric.key));
  const label = steps.length
    ? `${metric.label} owned over time: the first in ${firstDay ? monthOf(firstDay.day) : ""}, ${top} with a date today. Every one is listed by month below.`
    : `${metric.label} owned over time: none with a date yet.`;

  return (
    <div ref={box}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible" role="img" aria-label={label}>
          {axis.values.map((v, i) => (
            <g key={v}>
              <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} strokeWidth={1} className="stroke-line/35" />
              {narrow ? (
                i > 0 && (
                  <text x={L} y={y(v) - 4} className="fill-muted-foreground text-[11px] tabular-nums">
                    {formatValue(v, 0)}
                  </text>
                )
              ) : (
                <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                  {formatValue(v, 0)}
                </text>
              )}
            </g>
          ))}
          <line x1={L} x2={width - R} y1={yb} y2={yb} strokeWidth={1} className="stroke-line" />
          {xTicks.map(({ t, label: tick }) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={yb} y2={yb + 4} strokeWidth={1} className="stroke-line" />
              <text x={x(t)} y={yb + 16} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                {tick}
              </text>
            </g>
          ))}
          {steps.length > 0 && <path d={area} className="fill-gold/15" />}
          <path d={line} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-gold" />
        </svg>
      )}
    </div>
  );
}
