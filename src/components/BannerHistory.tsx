"use client";

import { useEffect, useMemo, useState } from "react";
import RarityIcon from "@/components/RarityIcon";
import { Button } from "@/components/ui/button";
import { FIFTY_FIFTY, chipClass } from "@/components/WishStats";
import bannerData from "@/data/genshin/banners.json";
import versionData from "@/data/genshin/versions.json";
import wishItems from "@/data/genshin/wishItems.json";
import { bannerHistory, bannerWindow, chapters, itemKey, newestVersion, type Banner, type BannerPhase, type BannerPulls, type BannerType } from "@/lib/genshin/bannerHistory";
import type { Pull, WishItem } from "@/lib/genshin/wishes";
import { getCharacterPortrait } from "@/lib/genshinCharacters";
import { weaponIcon } from "@/lib/genshin/weapons";
import { cn } from "@/lib/utils";

// The Wishes page's Banners view (Phase 10 step 4; layout A and pick 1 from
// .mockups/banners-view.html): a ledger with a row per version phase, newest
// first, Character Event and Weapon Event side by side and Chronicled Wish under
// them. Each banner shows its featured 5★s (a rarity edge if you got them there,
// dashed and faded if not), your wishes on it, the 5★s you got with their pity
// and 50/50, the featured 4★s with how many copies, and the pity carried on.
// Banners with no wishes stay in place, faded, saying so. Step 5 (pick A from
// .mockups/banners-chapters.html) splits the ledger into chapters with a band
// where each major version begins, and shows 10 phases at first with a See more
// button for 10 more.

const BANNERS = bannerData.banners as Banner[];
const NEWEST_VERSION = BANNERS.at(-1)!.version;
const STEP = 10;
/** Each major version's region, first day and line, by its major number ("7"). */
const MAJORS = new Map(versionData.majors.map((m) => [m.version.split(".")[0], m]));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TYPE_LABEL: Record<BannerType, string> = { character: "Character Event", weapon: "Weapon Event", chronicled: "Chronicled Wish" };
// How many of a Chronicled Wish's 5★ pool to show before "+N more".
const CHRONICLED_SHOWN = 6;
// Cells after the first: a rule above on phones, where they stack, and on the left from sm up.
const CELL = "border-t border-line/35 px-3 py-2.5 sm:border-l sm:border-t-0";

/** Names, rarities and kinds by banner key, from the wish item list. */
const ITEMS = new Map(Object.values(wishItems.items as Record<string, WishItem>).map((item) => [itemKey(item.name), item]));

const n = (value: number) => value.toLocaleString("en-US");
const day = (time: string) => `${MONTHS[Number(time.slice(5, 7)) - 1]} ${Number(time.slice(8, 10))}`;
const fullDay = (date: string) => `${day(date)}, ${date.slice(0, 4)}`;
/** "Nov 24 – Dec 15, 2026", with both years when it crosses one. */
export function bannerDates(start: string, end: string): string {
  const sy = start.slice(0, 4);
  const ey = end.slice(0, 4);
  return sy === ey ? `${day(start)} – ${day(end)}, ${ey}` : `${day(start)}, ${sy} – ${day(end)}, ${ey}`;
}

function ItemTile({ itemKey: key, size, got, copies }: { itemKey: string; size: number; got: boolean; copies?: number }) {
  const item = ITEMS.get(key);
  const name = item?.name ?? key;
  const icon = item?.type === "Character" ? getCharacterPortrait(key) : weaponIcon(key);
  const label = `${name}${copies && copies > 1 ? ` ×${copies}` : ""}${got ? "" : ", not pulled here"}`;
  return (
    <div role="img" aria-label={label} title={label} className={cn("relative shrink-0", !got && "opacity-50 grayscale")}>
      <RarityIcon src={icon} rarity={got ? item?.rarity : undefined} size={size} dashed={!got} />
      {copies !== undefined && copies > 1 && (
        <span aria-hidden="true" className="absolute bottom-0 right-0 bg-primary px-[3px] text-[10px] font-extrabold leading-[13px] text-primary-foreground">
          ×{copies}
        </span>
      )}
    </div>
  );
}

function FiveStarLine({ entry }: { entry: BannerPulls }) {
  if (entry.fiveStars.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {entry.fiveStars.map(({ pull, pity, fiftyFifty }) => (
        <li key={pull.id} className="inline-flex items-center gap-1.5">
          <span>
            <b className="text-rarity-5-text">{pull.name}</b> at {pity}
          </span>
          {fiftyFifty && <span className={cn(chipClass, FIFTY_FIFTY[fiftyFifty].chip)}>{FIFTY_FIFTY[fiftyFifty].label}</span>}
        </li>
      ))}
    </ul>
  );
}

function WishCount({ entry }: { entry: BannerPulls }) {
  if (entry.wishes === 0) return <p className="text-sm italic text-muted-foreground">No wishes</p>;
  return (
    <div>
      <p className="font-display text-[1.375rem] font-semibold leading-tight tabular-nums text-gold">
        {n(entry.wishes)}{" "}
        <span className="font-sans text-sm font-bold text-muted-foreground">{entry.wishes === 1 ? "wish" : "wishes"}</span>
      </p>
      <p className="text-xs text-muted-foreground">{entry.pityCarried} pity carried on</p>
    </div>
  );
}

function BannerCell({ entry, label }: { entry?: BannerPulls; label: string }) {
  const heading = <p className="mb-1.5 text-xs font-bold text-muted-foreground sm:sr-only">{label}</p>;
  if (!entry)
    return (
      <div className={CELL}>
        {heading}
        <p className="text-sm text-muted-foreground">No {label} banner in this phase</p>
      </div>
    );
  const got = new Set(entry.fiveStars.map((f) => itemKey(f.pull.name)));
  return (
    <div className={CELL}>
      {heading}
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 gap-1.5">
          {entry.banner.fiveStars.map((key) => (
            <ItemTile key={key} itemKey={key} size={44} got={got.has(key)} />
          ))}
        </div>
        <WishCount entry={entry} />
      </div>
      <FiveStarLine entry={entry} />
      {entry.wishes > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {entry.banner.fourStars.map((key) => (
            <ItemTile key={key} itemKey={key} size={30} got={!!entry.featuredFourStars[key]} copies={entry.featuredFourStars[key]} />
          ))}
        </div>
      )}
    </div>
  );
}

function ChronicledCell({ entry }: { entry: BannerPulls }) {
  const { banner } = entry;
  const got = new Set(entry.fiveStars.map((f) => itemKey(f.pull.name)));
  // The ones you got first, so a win is never folded into "+N more".
  const pool = [...banner.fiveStars].sort((a, b) => Number(got.has(b)) - Number(got.has(a)));
  const shownCount = Math.max(CHRONICLED_SHOWN, got.size);
  const more = pool.length - shownCount;
  return (
    <div className={cn(CELL, "sm:col-span-2 sm:col-start-2 sm:border-t")}>
      <p className="mb-1.5 text-xs font-bold text-muted-foreground">
        {TYPE_LABEL.chronicled} · {bannerDates(entry.start, entry.end)}
      </p>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {pool.slice(0, shownCount).map((key) => (
            <ItemTile key={key} itemKey={key} size={36} got={got.has(key)} />
          ))}
          {more > 0 && <span className="text-xs font-bold text-muted-foreground">+{more} more</span>}
        </div>
        <WishCount entry={entry} />
      </div>
      <FiveStarLine entry={entry} />
    </div>
  );
}

function PhaseRow({ phase, index }: { phase: BannerPhase; index: number }) {
  return (
    <li data-phase-index={index} className="grid grid-cols-1 border-t border-line/45 first:border-t-0 sm:grid-cols-[10.5rem_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="px-3 py-2.5">
        <h4 tabIndex={-1} className="scroll-mt-24 font-display text-[0.9375rem] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card">
          {phase.version} · Phase {phase.phase}
        </h4>
        <p className="text-xs font-semibold text-muted-foreground">{bannerDates(phase.start, phase.end)}</p>
      </div>
      <BannerCell entry={phase.character} label={TYPE_LABEL.character} />
      <BannerCell entry={phase.weapon} label={TYPE_LABEL.weapon} />
      {phase.chronicled && <ChronicledCell entry={phase.chronicled} />}
    </li>
  );
}

/** The band where a major version begins: its region, its versions in the list, its first day and its line. */
function VersionBand({ major, uid, headingId }: { major: string; uid: string; headingId: string }) {
  const info = MAJORS.get(major);
  const newest = newestVersion(BANNERS, major);
  // On the account's server clock, like the phase rows (as written with no UID).
  const first = BANNERS.find((b) => b.version === `${major}.0`);
  const start = first && /^\d{9,10}$/.test(uid) ? bannerWindow(first, uid).start.slice(0, 10) : info?.start;
  return (
    <div className="flex items-start gap-3 border-b border-line/45 bg-accent/40 px-3 py-3">
      <span aria-hidden="true" className="diamond mt-2 shrink-0" />
      <div>
        <h3 id={headingId} className="font-display text-lg font-semibold text-gold">
          Version {major}
          {info && ` · ${info.region}`}
        </h3>
        <p className="text-xs font-bold text-muted-foreground">
          {major}.0{newest && newest !== `${major}.0` && ` to ${newest}`}
          {start && ` · from ${fullDay(start)}`}
        </p>
        {info && <p className="mt-1 max-w-[44rem] text-sm text-ink-2">{info.line}</p>}
      </div>
    </div>
  );
}

export default function BannerHistory({ pulls, uid }: { pulls: Pull[]; uid: string }) {
  const history = useMemo(() => bannerHistory(pulls, BANNERS, uid), [pulls, uid]);
  const [count, setCount] = useState(STEP);
  // The first phase See more added, to move focus to (a DOM effect only; no state is set there).
  const [added, setAdded] = useState<number | null>(null);
  const shown = history.phases.slice(0, count);
  const left = history.phases.length - shown.length;
  // Each phase's place in the whole list, for focusing the first newly shown one.

  useEffect(() => {
    if (added === null) return;
    document.querySelector<HTMLElement>(`[data-phase-index="${added}"] h4`)?.focus();
  }, [added]);

  if (history.phases.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        None of your wishes are on a Character Event, Weapon Event or Chronicled Wish banner in the site&apos;s list yet.
      </p>
    );

  return (
    <div>
      <h2 className="sr-only">Banners</h2>
      <p className="mb-1 max-w-[46rem] text-sm text-ink-2">
        Every banner from your newest event wish back to your first, with the wishes you made on each. Featured items you got there
        have a rarity edge; the others are faded. Pity counts across banners, as in the history.
      </p>
      {history.unplaced > 0 && (
        <p className="mb-1 max-w-[46rem] text-sm text-muted-foreground">
          {n(history.unplaced)} {history.unplaced === 1 ? "wish isn't" : "wishes aren't"} on any banner in the site&apos;s
          list, so {history.unplaced === 1 ? "it isn't" : "they aren't"} shown here. The list goes up to version {NEWEST_VERSION}.
        </p>
      )}
      <div className="mt-3 border border-line bg-card">
        <div aria-hidden="true" className="hidden grid-cols-[10.5rem_minmax(0,1fr)_minmax(0,1fr)] border-b border-gold text-xs font-bold text-muted-foreground sm:grid">
          <span className="px-3 py-2">Version and phase</span>
          <span className="px-3 py-2">{TYPE_LABEL.character}</span>
          <span className="px-3 py-2">{TYPE_LABEL.weapon}</span>
        </div>
        {chapters(shown).map((chapter, i, all) => (
          <section
            key={chapter.major}
            aria-labelledby={`version-${chapter.major}`}
            className={cn(i > 0 && "border-t border-line")}
          >
            <VersionBand major={chapter.major} uid={uid} headingId={`version-${chapter.major}`} />
            <ol aria-label={`Version ${chapter.major} banners, newest first`}>
              {chapter.phases.map((phase, j) => (
                <PhaseRow
                  key={`${phase.version}-${phase.phase}`}
                  phase={phase}
                  index={all.slice(0, i).reduce((sum, c) => sum + c.phases.length, 0) + j}
                />
              ))}
            </ol>
          </section>
        ))}
      </div>
      {left > 0 ? (
        <Button
          variant="outline"
          className="mt-3 w-full"
          onClick={() => {
            setAdded(count);
            setCount(count + STEP);
          }}
        >
          See {Math.min(STEP, left)} more{" "}
          <span className="font-semibold text-muted-foreground">
            · {n(left)} older {left === 1 ? "phase" : "phases"} left
          </span>
        </Button>
      ) : (
        history.phases.length > STEP && (
          <p className="mt-3 text-center text-sm text-muted-foreground">That&apos;s every banner back to your first wish.</p>
        )
      )}
    </div>
  );
}
