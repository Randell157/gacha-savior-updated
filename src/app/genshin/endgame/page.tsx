"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { AbyssView, StygianView, TheaterView } from "@/components/EndgameViews";
import GenshinShell from "@/components/GenshinShell";
import PageGuide from "@/components/PageGuide";
import RequireAuth from "@/components/RequireAuth";
import Segmented from "@/components/Segmented";
import SignedOutBanner from "@/components/SignedOutBanner";
import { Button } from "@/components/ui/button";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useNow } from "@/hooks/useNow";
import { useRememberedState } from "@/hooks/useRememberedState";
import { useWishData } from "@/hooks/useWishData";
import { getCharacterDetails, isTraveler } from "@/lib/genshin/characterDetails";
import { coveringNow, serverClock, type EndgameCharacter } from "@/lib/genshin/endgame";
import { ABYSS_CYCLES, STYGIAN_SEASONS, THEATER_SEASONS } from "@/lib/genshin/endgameData";
import { isTeamSaved, MAX_TEAMS, type SavedLineup, type SavedTeam } from "@/lib/genshin/teams";
import { serverOffsetOf } from "@/lib/genshin/wishes";

// The Endgame modes tab (Phase 11 step 5; Stygian Onslaught added in Phase 13
// step 6): this cycle's Spiral Abyss, this season's Imaginarium Theater and
// Stygian Onslaught from the hand-written files, and the player's characters
// against them. Signed out, or with no upload, the facts still show.

type EndgameView = "abyss" | "theater" | "stygian";

export default function EndgamePage() {
  return (
    <RequireAuth skeleton="grid" signedOut={<Endgame signedIn={false} />}>
      <Endgame signedIn />
    </RequireAuth>
  );
}

/** The latest file that has started by `now`, for saying when the last one ran. */
function lastStarted<T extends { start: string }>(entries: T[], now: string): T | undefined {
  return entries.filter((e) => e.start <= now).at(-1);
}

function Endgame({ signedIn }: { signedIn: boolean }) {
  const { data, travelerElement, lastUploadedAt, teams, lineups, setTeams, setLineups, setTeamsAndLineups } = useGenshinData();
  const { wishes } = useWishData();
  const now = useNow();
  const [view, setView] = useRememberedState<EndgameView>("endgame:view", "abyss");

  const handleSaveTeam = async (team: SavedTeam): Promise<boolean> => {
    if (!signedIn || teams.length >= MAX_TEAMS || isTeamSaved(team.slots, teams)) return false;
    return setTeams([...teams, team]);
  };

  // A lineup made only of teams already saved leaves the teams alone.
  const handleSaveSquads = async (nextTeams: SavedTeam[], nextLineups: SavedLineup[]): Promise<boolean> =>
    nextTeams === teams ? setLineups(nextLineups) : setTeamsAndLineups(nextTeams, nextLineups);

  // Abyss and Theater reset at 04:00 on the account's server (Stygian uses its own server times); the saved wish history's UID says which server, else the viewer's clock.
  const offset = signedIn ? serverOffsetOf(wishes?.gameUid) : null;
  const clock = serverClock(now, offset);
  const cycle = coveringNow(ABYSS_CYCLES, now, offset);
  const season = coveringNow(THEATER_SEASONS, now, offset);
  const stygian = coveringNow(STYGIAN_SEASONS, now, offset);

  const characters = useMemo<EndgameCharacter[] | null>(
    () =>
      signedIn && data
        ? data.characters.map((c) => ({
            key: c.key,
            level: c.level,
            element: isTraveler(c.key) ? travelerElement : (getCharacterDetails(c.key)?.element ?? null),
          }))
        : null,
    [signedIn, data, travelerElement]
  );

  return (
    <GenshinShell
      title="Endgame modes"
      panel="ground"
      actions={<PageGuide page="endgame" state={!signedIn ? "signedOut" : data ? "data" : "empty"} canPoint />}
    >
      <p className="-mt-2 mb-5 text-sm text-ink-2">
        The current Spiral Abyss, Imaginarium Theater and Stygian Onslaught, and which of your characters are ready.
      </p>
      {!signedIn ? (
        <SignedOutBanner>Log in and upload your export to see which of your characters are ready.</SignedOutBanner>
      ) : (
        !data && (
          <div className="mb-6 flex flex-col gap-3 border border-line bg-card p-4 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
              <p className="text-sm">Upload your export on the Genshin overview to see which of your characters are ready.</p>
            </div>
            <Button asChild>
              <Link href="/genshin">Go to the Genshin overview</Link>
            </Button>
          </div>
        )
      )}
      <Segmented
        label="Show"
        guideTarget="endgame-mode"
        className="mb-5 max-sm:grid max-sm:w-full max-sm:grid-cols-3 max-sm:[&>button]:min-h-11 max-sm:[&>button]:justify-center max-sm:[&>button]:px-1.5 max-sm:[&>button]:text-center max-sm:[&>button]:text-[13px] max-sm:[&>button]:leading-tight"
        value={view}
        onChange={setView}
        options={[
          { value: "abyss", label: "Spiral Abyss" },
          { value: "theater", label: "Imaginarium Theater" },
          { value: "stygian", label: "Stygian Onslaught" },
        ]}
      />
      {view === "abyss" ? (
        <AbyssView
          key={cycle?.start ?? "abyss-none"}
          cycle={cycle}
          last={lastStarted(ABYSS_CYCLES, clock)}
          characters={characters}
          uploadedAt={lastUploadedAt}
          travelerElement={travelerElement}
          savedTeams={teams}
          lineups={lineups}
          onSaveTeam={signedIn && data ? handleSaveTeam : undefined}
          onSaveSquads={signedIn && data ? handleSaveSquads : undefined}
        />
      ) : view === "theater" ? (
        <TheaterView season={season} last={lastStarted(THEATER_SEASONS, clock)} characters={characters} uploadedAt={lastUploadedAt} />
      ) : (
        <StygianView
          key={stygian ? String(stygian.season) : "stygian-none"}
          season={stygian}
          last={lastStarted(STYGIAN_SEASONS, clock)}
          characters={characters}
          uploadedAt={lastUploadedAt}
          travelerElement={travelerElement}
          savedTeams={teams}
          lineups={lineups}
          onSaveTeam={signedIn && data ? handleSaveTeam : undefined}
          onSaveSquads={signedIn && data ? handleSaveSquads : undefined}
        />
      )}
    </GenshinShell>
  );
}
