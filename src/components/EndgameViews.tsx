"use client";

import { Fragment } from "react";
import { CharacterTile, ElementChip, ElementGroup, fileDay, Label, NothingOnFile, Waves } from "@/components/EndgameParts";
import {
  ABYSS_HALVES,
  ABYSS_READY_LEVEL,
  ABYSS_TEAM_SIZE,
  abyssReadiness,
  keyOf,
  THEATER_READY_LEVEL,
  theaterReadiness,
  thinSpots,
  type AbyssCycle,
  type AbyssFloor,
  type AbyssFloorReadiness,
  type AbyssHalfName,
  type EndgameCharacter,
  type TheaterSeason,
} from "@/lib/genshin/endgame";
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
      {uploadedAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}
      .
    </p>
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
          Floors, enemies and disorders are the game&apos;s, written up by Gacha Savior. The suggested elements are our own picks.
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
          <span className="font-extrabold text-gold">
            <span aria-hidden="true">✓ </span>8 ready
          </span>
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
            <span className="font-extrabold text-gold">
              <span aria-hidden="true">✓ </span>8 ready
            </span>{" "}
            for the two teams, with {readiness.readyCount} to choose from
          </p>
        ) : (
          <p className="text-[15px] text-ink-2">
            <span className="font-bold text-foreground">Not yet 8 ready:</span> {readiness.placeable} of the 8 you need for two teams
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
  const ownedKeys = new Set((characters ?? []).map((c) => keyOf(c.key)));
  const guests = new Set(season.specialGuests.map(keyOf));
  const allCovered = r ? r.modes.every((m) => m.enough) : false;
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
              Each mode needs that many characters of these elements or special guests, at its lowest level or above. Opening characters are
              lent to everyone as trials, so they don&apos;t count toward it.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              The season&apos;s elements, characters and modes are the game&apos;s, written up by Gacha Savior.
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
                  {r && !allCovered && <th scope="col">You</th>}
                </tr>
              </thead>
              <tbody>
                {(
                  r?.modes ??
                  season.modes.map((m) => ({
                    ...m,
                    have: undefined,
                    enough: false,
                  }))
                ).map((m) => (
                  <tr key={m.name}>
                    <th scope="row" className="font-bold text-foreground">
                      {m.name}
                    </th>
                    <td>{m.characters}</td>
                    <td>{m.minLevel}</td>
                    {r && !allCovered && m.have !== undefined && (
                      <td>
                        {m.enough ? (
                          <span className="font-extrabold text-gold">
                            <span aria-hidden="true">✓ </span>Covered
                          </span>
                        ) : (
                          <span className="font-extrabold text-foreground">
                            {m.have} of {m.characters}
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
                <span className="font-extrabold text-gold">
                  <span aria-hidden="true">✓ </span>Every mode covered
                </span>
                , with {atTop} of your characters at level {top} or higher.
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
              <SeasonTile key={k} characterKey={k} owned={r ? ownedKeys.has(keyOf(k)) : null} yes="Yours" no="Trial" />
            ))}
          </ul>
        </div>
        {season.specialGuests.length > 0 && (
          <div className="border border-line bg-card p-4 sm:px-5">
            <h3 className="font-display text-base font-semibold tracking-[0.02em]">Special guests</h3>
            <p className="mb-2.5 mt-0.5 text-pretty text-xs text-muted-foreground">
              Any element, but only if you own them or borrow one from a friend.
            </p>
            <ul className="flex flex-wrap gap-2.5">
              {season.specialGuests.map((k) => (
                <SeasonTile key={k} characterKey={k} owned={r ? ownedKeys.has(keyOf(k)) : null} yes="Yours" no="Not owned" />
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
              <span className="font-bold text-foreground">{r.cast.ready.length} ready</span> (level {THEATER_READY_LEVEL}+), without the
              opening characters.
            </p>
            {season.elements.map((e) => (
              <ElementGroup
                key={e}
                element={e}
                label={e}
                ready={r.cast.ready.filter((c) => c.element === e && !guests.has(keyOf(c.key)))}
                notReady={r.cast.notReady.filter((c) => c.element === e && !guests.has(keyOf(c.key)))}
                level={THEATER_READY_LEVEL}
                heading="h3"
              />
            ))}
            {season.specialGuests.length > 0 && (
              <ElementGroup
                element={null}
                label="Special guests"
                ready={r.cast.ready.filter((c) => guests.has(keyOf(c.key)))}
                notReady={r.cast.notReady.filter((c) => guests.has(keyOf(c.key)))}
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

function SeasonTile({ characterKey, owned, yes, no }: { characterKey: string; owned: boolean | null; yes: string; no: string }) {
  return (
    <CharacterTile
      className="w-[76px]"
      characterKey={characterKey}
      dim={owned === false}
      tag={owned === null ? undefined : owned ? yes : no}
      tagGold={owned === true}
    />
  );
}
