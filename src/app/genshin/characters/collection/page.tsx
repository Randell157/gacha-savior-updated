"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useFadeAfterLoading } from "@/hooks/useFadeAfterLoading";
import { setRememberedTabState, useRememberedState } from "@/hooks/useRememberedState";
import GenshinShell from "@/components/GenshinShell";
import PageSkeleton from "@/components/PageSkeleton";
import SignedOutBanner from "@/components/SignedOutBanner";
import ToggleSwitch from "@/components/ToggleSwitch";
import CharactersViewSwitch from "@/components/CharactersViewSwitch";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { NO_FILTERS, ROSTER_MEMORY_KEYS } from "@/lib/genshin/roster";
import { SAMPLE_GENSHIN_DATA } from "@/lib/genshin/sampleData";
import {
  collectionProgress,
  percentOwned,
  type CollectionCharacter,
  type CollectionFilter,
  type CollectionGroup,
  type Milestone,
} from "@/lib/genshin/collection";
import { GENSHIN_CHARACTERS, getCharacterPortrait, rosterKey } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";
import type { GenshinData } from "@/lib/genshin/types";

/** How many faces of who's missing show before "+N". */
const MAX_FACES = 8;

/**
 * Sets the roster to one filter, as if picked there: the whole group, owned and
 * not (option "Whole group"), with the search and other filters cleared so the
 * list matches the bar that was pressed.
 */
function showOnRoster(filter: CollectionFilter) {
  setRememberedTabState({
    [ROSTER_MEMORY_KEYS.filters]: { ...NO_FILTERS, [filter.group]: [filter.value] },
    [ROSTER_MEMORY_KEYS.ownedFilter]: "all",
    [ROSTER_MEMORY_KEYS.search]: "",
    ...(filter.sort ? { [ROSTER_MEMORY_KEYS.sortOrder]: filter.sort } : {}),
  });
}

/** The playable roster joined with the upload, A–Z, so the missing faces read in name order. */
function collectionCharacters(data: GenshinData | null | undefined): CollectionCharacter[] {
  const constellations = new Map((data?.characters ?? []).map((c) => [rosterKey(c.key), c.constellation]));
  return GENSHIN_CHARACTERS.map((c) => {
    const details = getCharacterDetails(c.key);
    const constellation = constellations.get(rosterKey(c.key));
    return {
      key: c.key,
      rarity: c.rarity,
      // The Manekin's "None" and the Traveler's missing element both mean no element group.
      element: details?.element && ELEMENT_CLASS[details.element] ? details.element : null,
      region: details?.region ?? null,
      owned: constellation !== undefined,
      constellation: constellation ?? null,
    };
  }).sort((a, b) => formatCharacterDisplayName(a.key).localeCompare(formatCharacterDisplayName(b.key)));
}

export default function CollectionPage() {
  const { user } = useAuth();
  const { data, loading } = useGenshinData();
  useFadeAfterLoading(loading);
  const [showMissing, setShowMissing] = useRememberedState("collection:showMissing", true);
  // Signed out, the page shows the made-up sample account, like the overview's sample.
  const shown = user ? data : SAMPLE_GENSHIN_DATA;
  const progress = useMemo(() => collectionProgress(collectionCharacters(shown)), [shown]);

  if (loading) return <PageSkeleton kind="cards" />;

  const percent = percentOwned(progress.owned, progress.total);
  const hasUpload = (shown?.characters.length ?? 0) > 0;

  return (
    <GenshinShell title="Characters" panel="ground" actions={<CharactersViewSwitch current="Collection" />}>
      {!user && (
        <SignedOutBanner>
          This is a made-up account. Log in to see how much of the roster you own.
        </SignedOutBanner>
      )}
      <p className="mb-4 text-sm text-muted-foreground">
        How much of the playable roster you own. The Traveler counts once; characters coming soon
        aren&apos;t counted.
      </p>
      {!hasUpload ? (
        <p className="border border-dashed border-input p-10 text-center text-sm text-muted-foreground">
          No characters yet. Upload your data on the{" "}
          <Link href="/genshin" className="font-semibold text-gold underline underline-offset-2">
            Genshin overview
          </Link>{" "}
          to see your collection here.
        </p>
      ) : (
        <>
          <section aria-label="Characters owned" className="border border-line bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <p className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold leading-none text-gold">{percent}%</span>
                <span className="text-sm font-semibold text-muted-foreground">
                  {progress.owned} of {progress.total} owned
                </span>
              </p>
              <Track percent={percent} fill="bg-gold" className="h-3 min-w-40 flex-1" />
              <ToggleSwitch checked={showMissing} onChange={setShowMissing}>
                Show who&apos;s missing
              </ToggleSwitch>
            </div>

            <h2 className="section-title mt-6">By element</h2>
            <p className="mb-2 mt-1 text-xs text-muted-foreground">
              The Traveler and the Wonderland Manekin are left out, since their element changes.
            </p>
            <BarGrid>
              {progress.elements.map((g) => (
                <BarRow
                  key={g.label}
                  group={g}
                  showMissing={showMissing}
                  elementClass={ELEMENT_CLASS[g.label]}
                  fill="bg-[var(--el)]"
                />
              ))}
            </BarGrid>
            <h2 className="section-title mb-2 mt-6">By region</h2>
            <BarGrid>
              {progress.regions.map((g) => (
                <BarRow key={g.label} group={g} showMissing={showMissing} fill="bg-gold" />
              ))}
            </BarGrid>
            <h2 className="section-title mb-2 mt-6">By rarity</h2>
            <BarGrid>
              {progress.rarities.map((g) => (
                <BarRow
                  key={g.label}
                  group={g}
                  showMissing={showMissing}
                  fill={g.filter.value === "5" ? "bg-rarity-5" : "bg-rarity-4"}
                />
              ))}
            </BarGrid>
          </section>

          <section aria-labelledby="milestones" className="mt-5 border border-line bg-card p-4 sm:p-5">
            <h2 id="milestones" className="section-title mb-2">
              Milestones
            </h2>
            <ul>
              {progress.open.map((m) => (
                <MilestoneRow key={m.id} milestone={m} showMissing={showMissing} />
              ))}
            </ul>
            {progress.done.length > 0 && (
              <>
                <h3 className="mb-1 mt-5 text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Done ({progress.done.length})
                </h3>
                <ul>
                  {progress.done.map((m) => (
                    <MilestoneRow key={m.id} milestone={m} showMissing={false} />
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </GenshinShell>
  );
}

function Track({ percent, fill, className }: { percent: number; fill: string; className?: string }) {
  return (
    <span aria-hidden className={cn("block bg-muted", className)}>
      <span className={cn("block h-full", fill)} style={{ width: `${percent}%` }} />
    </span>
  );
}

function BarGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid gap-x-7 gap-y-1 md:grid-cols-2">{children}</ul>;
}

function BarRow({
  group,
  showMissing,
  fill,
  elementClass,
}: {
  group: CollectionGroup;
  showMissing: boolean;
  fill: string;
  elementClass?: string;
}) {
  const percent = percentOwned(group.owned, group.total);
  const complete = group.owned === group.total;
  return (
    <li className={elementClass}>
      <Link
        href="/genshin/characters"
        onClick={() => showOnRoster(group.filter)}
        className="-mx-2 block rounded-sm px-2 py-1.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-baseline gap-2 text-sm">
          {elementClass && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rotate-45 self-center bg-[var(--el)]" />}
          <span className="font-bold text-foreground">{group.label}</span>
          {complete ? (
            <span className="ml-auto font-bold text-gold">All {group.total}</span>
          ) : (
            <span className="ml-auto whitespace-nowrap text-[13px] tabular-nums text-muted-foreground">
              <b className="font-bold text-foreground">{group.owned}</b> of {group.total} · {percent}%
            </span>
          )}
          <span aria-hidden className="text-muted-foreground">
            ›
          </span>
        </span>
        <Track percent={percent} fill={fill} className="mt-1.5 h-2" />
        {showMissing && <MissingFaces keys={group.missing} />}
      </Link>
    </li>
  );
}

function MilestoneRow({ milestone: m, showMissing }: { milestone: Milestone; showMissing: boolean }) {
  const done = m.have === m.total;
  return (
    <li className="border-b border-line/45 last:border-b-0">
      <Link
        href="/genshin/characters"
        onClick={() => showOnRoster(m.filter)}
        className="-mx-2 grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-sm px-2 py-2.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          aria-hidden
          className={cn("h-3.5 w-3.5 rotate-45 justify-self-center border-[1.5px]", done ? "border-gold bg-gold" : "border-line")}
        />
        <span className="text-sm font-bold text-foreground">
          {m.title}
          {done && <span className="sr-only">, done</span>}
        </span>
        <span className={cn("whitespace-nowrap text-[13px] tabular-nums", done ? "font-bold text-gold" : "text-muted-foreground")}>
          {done ? "Done" : `${m.total - m.have} to go · ${m.have}/${m.total}`}
        </span>
        {!done && m.detail && <span className="col-start-2 col-span-2 text-[13px] text-muted-foreground">{m.detail}</span>}
        {showMissing && !done && (
          <span className="col-start-2 col-span-2">
            <MissingFaces keys={m.missing} max={6} label={m.missingLabel} />
          </span>
        )}
      </Link>
    </li>
  );
}

/** Grayed faces of who's missing, then "+N"; their names are read out in place of the faces. */
function MissingFaces({ keys, max = MAX_FACES, label = "missing" }: { keys: string[]; max?: number; label?: string }) {
  if (keys.length === 0) return null;
  const shown = keys.slice(0, max);
  const more = keys.length - shown.length;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className="flex">
        {shown.map((key, i) => (
          <span
            key={key}
            title={formatCharacterDisplayName(key)}
            className={cn("relative h-6 w-6 overflow-hidden rounded-full bg-art ring-2 ring-card", i > 0 && "-ml-1.5")}
          >
            <Image
              src={getCharacterPortrait(key)}
              alt=""
              fill
              sizes="24px"
              className="object-cover opacity-75 grayscale-[60%]"
            />
          </span>
        ))}
      </span>
      <span aria-hidden>{more > 0 ? `+${more} ${label}` : label}</span>
      <span className="sr-only">
        {label.charAt(0).toUpperCase() + label.slice(1)}: {shown.map(formatCharacterDisplayName).join(", ")}
        {more > 0 && ` and ${more} more`}
      </span>
    </span>
  );
}
