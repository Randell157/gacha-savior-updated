"use client";

import { Fragment, useState } from "react";
import { CharacterTile, ElementChip, ElementGroup, EnemyIcon, fileDay, Label, NothingOnFile, Waves } from "@/components/EndgameParts";
import {
  ABYSS_HALVES,
  ABYSS_READY_LEVEL,
  ABYSS_TEAM_SIZE,
  abyssReadiness,
  STYGIAN_READY_LEVEL,
  STYGIAN_TEAM_SIZE,
  stygianReadiness,
  stygianThinSpots,
  THEATER_READY_LEVEL,
  theaterReadiness,
  thinSpots,
  type AbyssCycle,
  type AbyssFloor,
  type AbyssFloorReadiness,
  type AbyssHalfName,
  type EndgameCharacter,
  type StygianBoss,
  type StygianBossReadiness,
  type StygianDifficulty,
  type StygianReadiness,
  type StygianSeason,
  type StygianThinSpot,
  type TheaterSeason,
} from "@/lib/genshin/endgame";
import { itemKey } from "@/lib/genshin/itemKey";
import { dateLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

// The Endgame tab's two views (Phase 11 step 5; picks A, A and 1 from
// `.mockups/endgame.html`, with the critique's fixes). `characters` is null when
// there's nobody to line up: signed out, or signed in with no upload; the facts
// still show.

const HALF_TITLE: Record<AbyssHalfName, string> = {
  first: "First half",
  second: "Second half",
};

function SourceLine({ uploadedAt }: { uploadedAt: Date | null }) {
  if (!uploadedAt) return null;
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      From your upload on{" "}
      {dateLabel(uploadedAt)}
      .
    </p>
  );
}

/** A gold "✓ 8 ready"; the tick is left out for screen readers. */
function Ticked({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-extrabold text-gold">
      <span aria-hidden="true">✓ </span>
      {children}
    </span>
  );
}

const sameHalves = (floor: AbyssFloor) =>
  JSON.stringify([floor.halves.first.disorder, floor.halves.first.elements]) ===
  JSON.stringify([floor.halves.second.disorder, floor.halves.second.elements]);

export function AbyssView({
  cycle,
  last,
  characters,
  uploadedAt,
}: {
  cycle: AbyssCycle | undefined;
  last: AbyssCycle | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
}) {
  if (!cycle) return <NothingOnFile title="Spiral Abyss" what="Spiral Abyss cycle" last={last} />;
  const floors = characters ? abyssReadiness(cycle, characters) : null;
  return (
    <>
      <section className="frame" aria-labelledby="abyss-title">
        <h2 id="abyss-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Spiral Abyss
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(cycle.start)} to {fileDay(cycle.end, true)} · resets at 4:00 server time
        </p>
        <div className={cn("mt-4 grid gap-6", floors && "md:grid-cols-[1.3fr_1fr]")}>
          <div>
            <Label className="mb-1.5">Blessing of the Abyssal Moon</Label>
            <p className="text-sm leading-relaxed text-ink-2">
              <span className="font-bold text-foreground">{cycle.blessing.name}:</span> {cycle.blessing.summary}
            </p>
          </div>
          {floors && (
            <div>
              <Label className="mb-1.5">Your characters</Label>
              <ul className="space-y-1.5">
                {floors.map((f, i) => (
                  <FloorSummary key={f.floor} floor={cycle.floors[i]} readiness={f} />
                ))}
              </ul>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Floors, enemies and disorders come from the game, written up by Gacha Savior. The suggested elements are our own picks.
          {floors && ` Ready means level ${ABYSS_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
        </p>
        <SourceLine uploadedAt={floors ? uploadedAt : null} />
      </section>
      {cycle.floors.map((floor, i) => (
        <FloorSection key={floor.floor} floor={floor} readiness={floors?.[i] ?? null} />
      ))}
    </>
  );
}

/** ", and the first half has fewer than 4" (or both halves), when a half is short. */
function shortHalves(r: AbyssFloorReadiness): string {
  const short = ABYSS_HALVES.filter((h) => r.halves[h].ready.length < ABYSS_TEAM_SIZE);
  if (short.length === 2) return `, and both halves have fewer than ${ABYSS_TEAM_SIZE}`;
  return short.length ? `, and the ${short[0]} half has fewer than ${ABYSS_TEAM_SIZE}` : "";
}

/** A floor's line in the summary: 8 ready or not, each half's count, and any suggested element that's thin. */
function FloorSummary({ floor, readiness }: { floor: AbyssFloor; readiness: AbyssFloorReadiness }) {
  const merged = sameHalves(floor);
  const thin = thinSpots(floor, readiness).filter((t) => !merged || t.half === "first");
  return (
    <li className="border-b border-line/45 pb-1.5 text-sm">
      <div className="flex items-center justify-between gap-3">
        <a
          href={`#floor-${floor.floor}`}
          className="inline-flex min-h-6 items-center underline decoration-line underline-offset-[3px] hover:text-gold"
        >
          Floor {floor.floor}
        </a>
        {readiness.eightReady ? (
          <Ticked>8 ready</Ticked>
        ) : (
          <span className="font-extrabold text-foreground">{readiness.placeable} of 8 ready</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {merged
          ? `${readiness.readyCount} ready for both halves`
          : `First half ${readiness.halves.first.ready.length} ready · second half ${readiness.halves.second.ready.length}`}
      </p>
      {thin.length > 0 && (
        <p className="text-pretty text-xs text-ink-2">
          <span className="font-bold text-foreground">Few ready:</span>{" "}
          {thin.map((t) => `${t.ready} ${t.element}${merged ? "" : ` (${t.half} half)`}`).join(", ")}
        </p>
      )}
    </li>
  );
}

function FloorSection({ floor, readiness }: { floor: AbyssFloor; readiness: AbyssFloorReadiness | null }) {
  const merged = sameHalves(floor);
  return (
    <section id={`floor-${floor.floor}`} className="mt-6 scroll-mt-24 space-y-3.5" aria-labelledby={`floor-${floor.floor}-title`}>
      <h2 id={`floor-${floor.floor}-title`} className="section-title">
        Floor {floor.floor}
      </h2>
      <Chambers floor={floor} />
      {readiness &&
        (readiness.eightReady ? (
          <p className="text-pretty text-[15px] text-ink-2">
            <Ticked>8 ready</Ticked>{" "}
            for the two teams, with {readiness.readyCount} to choose from
          </p>
        ) : (
          <p className="text-[15px] text-ink-2">
            <span className="font-bold text-foreground">Not ready yet:</span> you have {readiness.placeable} of the 8 characters you need for two teams
            {shortHalves(readiness)}
          </p>
        ))}
      <div className="grid gap-4 md:grid-cols-2">
        {merged ? (
          <TeamCard floor={floor} halves={ABYSS_HALVES} readiness={readiness} />
        ) : (
          ABYSS_HALVES.map((h) => <TeamCard key={h} floor={floor} halves={[h]} readiness={readiness} />)
        )}
      </div>
    </section>
  );
}

/** The chambers: a ledger with both halves side by side, or each chamber's halves stacked on phones. */
function Chambers({ floor }: { floor: AbyssFloor }) {
  return (
    <div className="border border-line bg-card p-4 sm:px-5">
      <table className="ledger hidden w-full sm:table">
        <caption className="sr-only">Floor {floor.floor} enemies by chamber</caption>
        <thead>
          <tr>
            <th scope="col">Chamber</th>
            <th scope="col">First half</th>
            <th scope="col">Second half</th>
          </tr>
        </thead>
        <tbody>
          {floor.chambers.map((c) => (
            <tr key={c.chamber} className="align-top">
              <th scope="row" className="w-28 whitespace-nowrap !py-2.5 font-bold text-foreground">
                Chamber {c.chamber}
                <span className="block text-xs font-semibold text-muted-foreground">Lv {c.level}</span>
              </th>
              <td className="!py-2.5">
                <Waves waves={c.first} />
              </td>
              <td className="!py-2.5">
                <Waves waves={c.second} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-3 sm:hidden">
        {floor.chambers.map((c, i) => (
          <div key={c.chamber} className={cn(i > 0 && "border-t border-line/45 pt-3")}>
            <h3 className="font-extrabold">
              Chamber {c.chamber} <span className="font-semibold text-muted-foreground">· Lv {c.level}</span>
            </h3>
            {ABYSS_HALVES.map((h) => (
              <Fragment key={h}>
                <h4 className="mb-0.5 mt-2 font-display text-[13px] font-semibold text-gold">{HALF_TITLE[h]}</h4>
                <Waves waves={c[h]} />
              </Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamCard({ floor, halves, readiness }: { floor: AbyssFloor; halves: AbyssHalfName[]; readiness: AbyssFloorReadiness | null }) {
  const half = floor.halves[halves[0]];
  const both = halves.length === 2;
  const pool = readiness?.halves[halves[0]];
  return (
    <div className={cn("border border-line bg-card p-4 sm:px-5", both && "md:col-span-2")}>
      <h3 className="mb-1.5 font-display text-base font-semibold tracking-[0.02em]">{both ? "Both halves" : HALF_TITLE[halves[0]]}</h3>
      <ul className="mb-2.5 list-disc pl-4 text-[13px] text-ink-2">
        {half.disorder.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-1.5">
        <Label as="span">Suggested</Label>
        {half.elements.map((e) => (
          <ElementChip key={e} element={e} />
        ))}
      </div>
      <p className="mb-2.5 mt-1 text-pretty text-xs text-muted-foreground">{half.why} Our pick, not the game&apos;s.</p>
      {pool && (
        <>
          {both && (
            <p className="mb-2 text-sm font-bold">Both halves share this disorder, so pick 8 different characters: 4 for each team.</p>
          )}
          <div className="space-y-3.5">
            {half.elements.map((e) => (
              <ElementGroup
                key={e}
                element={e}
                label={e}
                ready={pool.ready.filter((c) => c.element === e)}
                notReady={pool.notReady.filter((c) => c.element === e)}
                level={ABYSS_READY_LEVEL}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function TheaterView({
  season,
  last,
  characters,
  uploadedAt,
}: {
  season: TheaterSeason | undefined;
  last: TheaterSeason | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
}) {
  if (!season) return <NothingOnFile title="Imaginarium Theater" what="Imaginarium Theater season" last={last} />;
  const r = characters ? theaterReadiness(season, characters) : null;
  const guests = new Set(season.specialGuests.map(itemKey));
  const allCovered = r ? r.modes.every((m) => m.enough) : false;
  // The "You" column, until every mode is covered.
  const counts = r && !allCovered ? r.modes : null;
  const top = Math.max(...season.modes.map((m) => m.minLevel));
  const atTop = r ? r.cast.ready.concat(r.cast.notReady).filter((c) => c.level >= top).length : 0;
  return (
    <>
      <section className="frame" aria-labelledby="theater-title">
        <h2 id="theater-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Imaginarium Theater · Season {season.season}
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(season.start)} to {fileDay(season.end, true)} · resets at 4:00 server time
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {season.elements.map((e) => (
            <ElementChip key={e} element={e} />
          ))}
        </div>
        <div className="mt-4 grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div>
            <Label className="mb-1.5">How it counts</Label>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-ink-2">
              Each mode needs a set number of characters at its level or higher. Only characters of this season&apos;s elements and special
              guests count. Opening characters are lent to everyone as trials, so they don&apos;t count.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              The season&apos;s elements, characters and modes come from the game, written up by Gacha Savior.
              {r && ` Ready means level ${THEATER_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
            </p>
            <SourceLine uploadedAt={r ? uploadedAt : null} />
          </div>
          <div>
            <table className="ledger w-full">
              <caption className="sr-only">Characters each mode needs</caption>
              <thead>
                <tr>
                  <th scope="col">Mode</th>
                  <th scope="col">Needs</th>
                  <th scope="col">From level</th>
                  {counts && <th scope="col">You</th>}
                </tr>
              </thead>
              <tbody>
                {season.modes.map((m, i) => (
                  <tr key={m.name}>
                    <th scope="row" className="font-bold text-foreground">
                      {m.name}
                    </th>
                    <td>{m.characters}</td>
                    <td>{m.minLevel}</td>
                    {counts && (
                      <td>
                        {counts[i].enough ? (
                          <Ticked>Covered</Ticked>
                        ) : (
                          <span className="font-extrabold text-foreground">
                            {counts[i].have} of {m.characters}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {allCovered && (
              <p className="mt-2 text-sm text-ink-2">
                <Ticked>Every mode covered</Ticked>
                , with {atTop} of your cast at level {top} or higher.
              </p>
            )}
          </div>
        </div>
      </section>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="border border-line bg-card p-4 sm:px-5">
          <h3 className="font-display text-base font-semibold tracking-[0.02em]">Opening characters</h3>
          <p className="mb-2.5 mt-0.5 text-pretty text-xs text-muted-foreground">
            Everyone gets these as trials. If you own one, your copy gets +20% HP, ATK and DEF this season.
          </p>
          <ul className="flex flex-wrap gap-2.5">
            {season.openingCharacters.map((k) => (
              <SeasonTile key={k} characterKey={k} owned={r && r.openingOwned.includes(k)} no="Trial" />
            ))}
          </ul>
        </div>
        {season.specialGuests.length > 0 && (
          <div className="border border-line bg-card p-4 sm:px-5">
            <h3 className="font-display text-base font-semibold tracking-[0.02em]">Special guests</h3>
            <p className="mb-2.5 mt-0.5 text-pretty text-xs text-muted-foreground">
              They count whatever their element, as long as you own them or borrow one from a friend.
            </p>
            <ul className="flex flex-wrap gap-2.5">
              {season.specialGuests.map((k) => (
                <SeasonTile key={k} characterKey={k} owned={r && !r.missingGuests.includes(k)} no="Not owned" />
              ))}
            </ul>
          </div>
        )}
      </div>
      {r && (
        <section className="mt-6" aria-labelledby="cast-title">
          <h2 id="cast-title" className="section-title mb-3.5">
            Your cast
          </h2>
          <div className="space-y-3.5 border border-line bg-card p-4 sm:px-5">
            <p className="text-sm text-ink-2">
              <span className="font-bold text-foreground">{r.cast.ready.length} ready</span> (level {THEATER_READY_LEVEL} or higher), not counting
              the opening characters.
            </p>
            {season.elements.map((e) => (
              <ElementGroup
                key={e}
                element={e}
                label={e}
                ready={r.cast.ready.filter((c) => c.element === e && !guests.has(itemKey(c.key)))}
                notReady={r.cast.notReady.filter((c) => c.element === e && !guests.has(itemKey(c.key)))}
                level={THEATER_READY_LEVEL}
                heading="h3"
              />
            ))}
            {season.specialGuests.length > 0 && (
              <ElementGroup
                element={null}
                label="Special guests"
                ready={r.cast.ready.filter((c) => guests.has(itemKey(c.key)))}
                notReady={r.cast.notReady.filter((c) => guests.has(itemKey(c.key)))}
                level={THEATER_READY_LEVEL}
                heading="h3"
              />
            )}
          </div>
        </section>
      )}
    </>
  );
}

/** A character the season names, tagged "Yours" or with `no`; without a tag when `owned` is null. */
function SeasonTile({ characterKey, owned, no }: { characterKey: string; owned: boolean | null; no: string }) {
  return (
    <CharacterTile
      className="w-[76px]"
      characterKey={characterKey}
      dim={owned === false}
      tag={owned === null ? undefined : owned ? "Yours" : no}
      tagGold={owned === true}
    />
  );
}

/** "4:00" from "2027-01-26 04:00:00". */
function clockTime(time: string): string {
  const [h, m] = time.slice(11, 16).split(":");
  return `${Number(h)}:${m}`;
}

/** Pulls out rules shared by every difficulty so the ledger table shows only what changes per tier. */
function splitDifficultyRules(difficulties: StygianDifficulty[]) {
  const first = difficulties[0]?.rules ?? [];
  const shared = first.filter((rule) => difficulties.every((d) => d.rules.includes(rule)));
  const sharedSet = new Set(shared);
  return {
    shared,
    perDifficulty: difficulties.map((d) => ({
      ...d,
      uniqueRules: d.rules.filter((r) => !sharedSet.has(r)),
    })),
  };
}

/** Explains the 12-place readiness summary, naming short battlefields or shared-pool limits. */
function stygianSummaryReason(r: StygianReadiness): string {
  if (r.twelveReady) return `${r.readyCount} ready characters to choose from.`;
  const short = r.bosses.filter((b) => b.characters.ready.length < STYGIAN_TEAM_SIZE).map((b) => b.battlefield);
  if (short.length === 0) {
    return `Each character can fight only once, so your ${r.readyCount} ready characters fill just ${r.placeable} of 12 places.`;
  }
  if (short.length === r.bosses.length) {
    return `Each battlefield has fewer than ${STYGIAN_TEAM_SIZE} ready.`;
  }
  const shortText =
    short.length === 1
      ? `Battlefield ${short[0]} has fewer than ${STYGIAN_TEAM_SIZE} ready`
      : `Battlefields ${short[0]} and ${short[1]} have fewer than ${STYGIAN_TEAM_SIZE} ready`;
  const cappedSum = r.bosses.reduce((n, b) => n + Math.min(b.characters.ready.length, STYGIAN_TEAM_SIZE), 0);
  if (r.placeable < cappedSum) {
    return `${shortText}, and some characters suit more than one boss (${r.readyCount} ready in total).`;
  }
  return `${shortText}.`;
}

/** Groups thin spots by element so repeated elements read "1 Anemo (Battlefields 1, 2, 3)". */
function formatStygianThinSpots(spots: StygianThinSpot[]): string {
  const grouped = new Map<string, { ready: number; battlefields: number[] }>();
  for (const s of spots) {
    const entry = grouped.get(s.element);
    if (entry) entry.battlefields.push(s.battlefield);
    else grouped.set(s.element, { ready: s.ready, battlefields: [s.battlefield] });
  }
  return [...grouped.entries()]
    .map(([el, { ready, battlefields }]) => {
      const bf = battlefields.length === 1 ? `Battlefield ${battlefields[0]}` : `Battlefields ${battlefields.join(", ")}`;
      return `${ready} ${el} (${bf})`;
    })
    .join(", ");
}

/** Returns the earlier battlefield number when two bosses share the exact same suggested elements. */
function sameElementsAs(bosses: StygianBoss[], index: number): number | null {
  const sig = [...bosses[index].elements].sort().join("|");
  for (let i = 0; i < index; i++) {
    if ([...bosses[i].elements].sort().join("|") === sig) return bosses[i].battlefield;
  }
  return null;
}

export function StygianView({
  season,
  last,
  characters,
  uploadedAt,
}: {
  season: StygianSeason | undefined;
  last: StygianSeason | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
}) {
  if (!season) return <NothingOnFile title="Stygian Onslaught" what="Stygian Onslaught season" last={last} endDayBefore={false} />;
  const r = characters ? stygianReadiness(season, characters) : null;
  const thin = r ? stygianThinSpots(season, r) : [];
  const { shared, perDifficulty } = splitDifficultyRules(season.difficulties);

  return (
    <>
      <section className="frame" aria-labelledby="stygian-title">
        <h2 id="stygian-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Stygian Onslaught · Season {season.season}: {season.name}
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(season.start)} to {fileDay(season.end)} · ends at {clockTime(season.end)} server time
        </p>
        <div className={cn("mt-4 grid gap-6", r && "md:grid-cols-[1.35fr_1fr]")}>
          <div>
            <Label className="mb-1.5">Menacing, Fearless and Dire</Label>
            {shared.length > 0 && (
              <ul className="mb-3 list-disc space-y-1 pl-4 text-sm text-ink-2">
                {shared.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            )}
            <table className="ledger hidden w-full sm:table">
              <caption className="sr-only">Stygian Onslaught difficulties and rules</caption>
              <thead>
                <tr>
                  <th scope="col">Difficulty</th>
                  <th scope="col">Boss Lv</th>
                  <th scope="col">What changes</th>
                </tr>
              </thead>
              <tbody>
                {perDifficulty.map((d) => (
                  <tr key={d.name} className="align-top">
                    <th scope="row" className="whitespace-nowrap font-bold text-foreground">
                      {d.name}
                    </th>
                    <td className="whitespace-nowrap text-foreground">Lv {d.level}</td>
                    <td className="text-ink-2">{d.uniqueRules.length ? d.uniqueRules.join(" ") : "Same rules."}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line/45 sm:hidden">
              {perDifficulty.map((d) => (
                <li key={d.name} className="py-2 first:pt-0 last:pb-0">
                  <h4 className="flex items-baseline justify-between text-sm font-bold text-foreground">
                    <span>{d.name}</span>
                    <span className="tabular-nums">Lv {d.level}</span>
                  </h4>
                  <p className="mt-0.5 text-[13px] text-ink-2">{d.uniqueRules.length ? d.uniqueRules.join(" ") : "Same rules."}</p>
                </li>
              ))}
            </ul>
          </div>
          {r && (
            <div>
              <Label className="mb-1.5">Your characters</Label>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 border-b border-gold pb-2 text-sm">
                <span className="text-ink-2">Three teams of 4, no repeats</span>
                {r.twelveReady ? (
                  <Ticked>12 ready</Ticked>
                ) : (
                  <span className="font-extrabold tabular-nums text-foreground">{r.placeable} of 12 ready</span>
                )}
              </div>
              <p className="mb-2 text-pretty text-xs text-ink-2">{stygianSummaryReason(r)}</p>
              <ul className="divide-y divide-line/45">
                {season.bosses.map((b, i) => {
                  const count = r.bosses[i]?.characters.ready.length ?? 0;
                  return (
                    <li key={b.battlefield} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                      <a
                        href={`#battlefield-${b.battlefield}`}
                        className="inline-flex min-h-6 items-center underline decoration-line underline-offset-[3px] hover:text-gold"
                      >
                        Battlefield {b.battlefield} · {b.name}
                      </a>
                      {count >= STYGIAN_TEAM_SIZE ? (
                        <span className="shrink-0 text-[13px] tabular-nums">
                          <Ticked>{count} ready</Ticked>
                        </span>
                      ) : (
                        <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-foreground">
                          {count} of {STYGIAN_TEAM_SIZE} ready
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {thin.length > 0 && (
                <p className="mt-2 text-pretty text-xs text-ink-2">
                  <span className="font-bold text-foreground">Few ready:</span> {formatStygianThinSpots(thin)}
                </p>
              )}
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Bosses, levels and rules come from the game, written up by Gacha Savior. The suggested elements are our own picks.
          {r && ` Ready means level ${STYGIAN_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
        </p>
        <SourceLine uploadedAt={r ? uploadedAt : null} />
      </section>

      <section className="mt-6" aria-labelledby="battlefields-title">
        <h2 id="battlefields-title" className="section-title">
          Battlefields
        </h2>
        <p className="mb-3.5 mt-1 text-[13px] text-ink-2">Each character can fight only one of these bosses.</p>
        <div className="space-y-4">
          {season.bosses.map((boss, i) => (
            <StygianBossCard
              key={boss.battlefield}
              boss={boss}
              sameAs={sameElementsAs(season.bosses, i)}
              readiness={r?.bosses[i] ?? null}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function StygianBossCard({
  boss,
  sameAs,
  readiness,
}: {
  boss: StygianBoss;
  sameAs: number | null;
  readiness: StygianBossReadiness | null;
}) {
  const [showMechanics, setShowMechanics] = useState(false);
  const readyCount = readiness?.characters.ready.length ?? 0;

  return (
    <article
      id={`battlefield-${boss.battlefield}`}
      aria-labelledby={`battlefield-${boss.battlefield}-title`}
      className="scroll-mt-24 border border-line bg-card p-4 sm:px-5"
    >
      <div className="flex items-center gap-3">
        <EnemyIcon name={boss.name} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-muted-foreground">
                Battlefield {boss.battlefield}
              </p>
              <h3
                id={`battlefield-${boss.battlefield}-title`}
                className="text-balance font-display text-base font-semibold tracking-[0.02em] text-foreground"
              >
                {boss.name}
              </h3>
            </div>
            {readiness &&
              (readyCount >= STYGIAN_TEAM_SIZE ? (
                <span className="shrink-0 text-[13px] tabular-nums">
                  <Ticked>{readyCount} ready</Ticked>
                </span>
              ) : (
                <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-foreground">
                  {readyCount} of {STYGIAN_TEAM_SIZE} ready
                </span>
              ))}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Label as="span">Suggested</Label>
        {boss.elements.map((e) => (
          <ElementChip key={e} element={e} />
        ))}
      </div>
      <p className="mt-1.5 text-pretty text-xs text-muted-foreground">
        {boss.why} Our pick, not the game&apos;s.{sameAs !== null && ` Same elements as Battlefield ${sameAs}.`}
      </p>

      {boss.mechanics && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showMechanics}
            onClick={() => setShowMechanics((v) => !v)}
            className="inline-flex min-h-6 items-center text-[13px] font-bold text-gold underline underline-offset-2"
          >
            {showMechanics ? "Hide boss mechanics" : "Show boss mechanics"}
            <span className="sr-only"> for {boss.name}</span>
          </button>
          {showMechanics && (
            <div className="mt-2 space-y-2 border border-line/60 bg-background p-3 text-[13px] text-ink-2">
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-[0.06em] text-foreground">Menacing</h4>
                <ul className="list-disc space-y-1 pl-4">
                  {boss.mechanics.menacing.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-[0.06em] text-foreground">Fearless and Dire changes</h4>
                <ul className="list-disc space-y-1 pl-4">
                  {boss.mechanics.fearlessDire.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {readiness && (
        <div className="mt-3.5 grid gap-4 border-t border-line/45 pt-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {boss.elements.map((e) => (
            <ElementGroup
              key={e}
              element={e}
              label={e}
              ready={readiness.characters.ready.filter((c) => c.element === e)}
              notReady={readiness.characters.notReady.filter((c) => c.element === e)}
              level={STYGIAN_READY_LEVEL}
            />
          ))}
        </div>
      )}
    </article>
  );
}
