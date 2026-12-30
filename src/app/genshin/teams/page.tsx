"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Info, Plus } from "lucide-react";
import GenshinShell from "@/components/GenshinShell";
import OfflineNote from "@/components/OfflineNote";
import PageGuide from "@/components/PageGuide";
import RequireAuth from "@/components/RequireAuth";
import Segmented from "@/components/Segmented";
import SignedOutBanner from "@/components/SignedOutBanner";
import { LineupCard, TeamCard } from "@/components/TeamCards";
import {
  DeleteConfirmDialog,
  LineupEditorDialog,
  TeamEditorDialog,
  type DeleteTargetSnapshot,
} from "@/components/TeamDialogs";
import TeamSuggestionsDialog, { type EditorResult, type TeamSuggestionDraft } from "@/components/TeamSuggestionsDialog";
import { Button } from "@/components/ui/button";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { useRememberedState } from "@/hooks/useRememberedState";
import { getCharacterDetails, isTraveler } from "@/lib/genshin/characterDetails";
import type { EndgameCharacter } from "@/lib/genshin/endgame";
import {
  lineupsUsingTeam,
  MAX_LINEUPS,
  MAX_TEAMS,
  removeTeamFromLineups,
  type SavedLineup,
  type SavedTeam,
} from "@/lib/genshin/teams";
import { cn } from "@/lib/utils";

// My teams tab (/genshin/teams, Phase 14 Step 4; picks 1A, 2A, 3A, 4A from
// `.mockups/my-teams.html` plus critique fixes and humanized copy).
// Private to the account (`users/{uid}/games/genshin`), never on public profiles.

type TeamsView = "teams" | "lineups";

interface PendingDelete {
  kind: "team" | "lineup";
  id: string;
  name: string;
  snapshot: DeleteTargetSnapshot;
}

export default function TeamsPage() {
  return (
    <RequireAuth skeleton="cards" signedOut={<TeamsContent signedIn={false} />}>
      <TeamsContent signedIn />
    </RequireAuth>
  );
}

function TeamsContent({ signedIn }: { signedIn: boolean }) {
  const {
    data,
    travelerElement,
    teams,
    lineups,
    setTeams,
    setLineups,
    setTeamsAndLineups,
  } = useGenshinData();
  const lock = useOfflineLock();
  const [view, setView] = useRememberedState<TeamsView>("teams:view", "teams");

  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<SavedTeam | null>(null);
  const [teamPrefill, setTeamPrefill] = useState<TeamSuggestionDraft | null>(null);
  const [suggestDialogOpen, setSuggestDialogOpen] = useState(false);
  const [lineupDialogOpen, setLineupDialogOpen] = useState(false);
  const [editingLineup, setEditingLineup] = useState<SavedLineup | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const statusRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  // "Edit first" opens the team editor over the team ideas, which stay open (but hidden) to go back to.
  // Holds that visit's number, so a save that finishes late can't report to team ideas opened since.
  const [ideaVisit, setIdeaVisit] = useState<number | null>(null);
  const [editorResult, setEditorResult] = useState<EditorResult | null>(null);
  const currentVisit = useRef(0);
  const editFirstRef = useRef<HTMLElement | null>(null);
  /** Kept until the editor is gone: screen readers skip what changes under an open dialog */
  const heldResult = useRef<EditorResult | null>(null);

  const reportToIdeas = (result: EditorResult) => {
    if (editFirstRef.current) heldResult.current = result;
    else setEditorResult(result);
  };

  const ownedKeys = useMemo(() => (data ? data.characters.map((c) => c.key) : []), [data]);
  const endgameCharacters = useMemo<EndgameCharacter[]>(
    () =>
      data
        ? data.characters.map((c) => ({
            key: c.key,
            level: c.level,
            element: isTraveler(c.key) ? travelerElement : (getCharacterDetails(c.key)?.element ?? null),
          }))
        : [],
    [data, travelerElement],
  );
  const teamsById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const pageState = !signedIn ? "signedOut" : data ? "data" : "empty";
  const atTeamCap = teams.length >= MAX_TEAMS;
  const atLineupCap = lineups.length >= MAX_LINEUPS;
  const lineupsNeedTeam = view === "lineups" && !atLineupCap && teams.length === 0;

  const rememberTrigger = () => {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };

  const restoreTriggerFocus = () => {
    const el = returnFocusRef.current;
    returnFocusRef.current = null;
    if (el && el.isConnected) {
      el.focus();
    } else {
      statusRef.current?.focus();
    }
  };

  const openNewTeam = () => {
    if (lock.offline || atTeamCap) return;
    rememberTrigger();
    setIdeaVisit(null);
    setEditingTeam(null);
    setTeamPrefill(null);
    setTeamDialogOpen(true);
  };

  const openSuggestTeam = () => {
    rememberTrigger();
    currentVisit.current += 1;
    setIdeaVisit(null);
    setEditorResult(null);
    setSuggestDialogOpen(true);
  };

  const openEditTeam = (team: SavedTeam) => {
    if (lock.offline) return;
    rememberTrigger();
    setIdeaVisit(null);
    setEditingTeam(team);
    setTeamPrefill(null);
    setTeamDialogOpen(true);
  };

  const openNewLineup = () => {
    if (lock.offline || atLineupCap || teams.length === 0) return;
    rememberTrigger();
    setEditingLineup(null);
    setLineupDialogOpen(true);
  };

  const openEditLineup = (lineup: SavedLineup) => {
    if (lock.offline) return;
    rememberTrigger();
    setEditingLineup(lineup);
    setLineupDialogOpen(true);
  };

  const openDeleteTeam = (team: SavedTeam) => {
    if (lock.offline) return;
    rememberTrigger();
    const affected = lineupsUsingTeam(lineups, team.id);
    const description =
      affected.length > 0
        ? `This removes "${team.name}" from your saved teams. It also leaves an empty slot in ${affected.map((l) => l.name).join(", ")}.`
        : `This removes "${team.name}" from your saved teams.`;
    setPendingDelete({
      kind: "team",
      id: team.id,
      name: team.name,
      snapshot: {
        key: `team:${team.id}`,
        title: `Delete "${team.name}"?`,
        description,
        confirmLabel: "Delete team",
      },
    });
    setDeleteDialogOpen(true);
  };

  const openDeleteLineup = (lineup: SavedLineup) => {
    if (lock.offline) return;
    rememberTrigger();
    setPendingDelete({
      kind: "lineup",
      id: lineup.id,
      name: lineup.name,
      snapshot: {
        key: `lineup:${lineup.id}`,
        title: `Delete "${lineup.name}"?`,
        description: "This removes the lineup. Your saved teams stay.",
        confirmLabel: "Delete lineup",
      },
    });
    setDeleteDialogOpen(true);
  };

  /** For a save that failed after its dialog, which would have said so, was closed. */
  const reportFailure = (what: "team" | "lineup" | "changes") =>
    setStatusMessage(`Couldn't save your ${what}. Check your connection and try again.`);

  const handleSaveTeam = async (saved: SavedTeam): Promise<boolean> => {
    const exists = teams.some((t) => t.id === saved.id);
    // The list can fill up while the dialog is open (a reload after another tab saved one).
    if (!exists && atTeamCap) return false;
    const next = exists ? teams.map((t) => (t.id === saved.id ? saved : t)) : [...teams, saved];
    const ok = await setTeams(next);
    if (ok) {
      setStatusMessage(exists ? `Saved "${saved.name}".` : `Added "${saved.name}".`);
    }
    return ok;
  };

  const handleSaveLineup = async (saved: SavedLineup): Promise<boolean> => {
    const exists = lineups.some((l) => l.id === saved.id);
    if (!exists && atLineupCap) return false;
    const next = exists ? lineups.map((l) => (l.id === saved.id ? saved : l)) : [...lineups, saved];
    const ok = await setLineups(next);
    if (ok) {
      setStatusMessage(exists ? `Saved "${saved.name}".` : `Added "${saved.name}".`);
    }
    return ok;
  };

  const handleConfirmDelete = async (): Promise<boolean> => {
    if (!pendingDelete) return false;
    if (pendingDelete.kind === "team") {
      const nextTeams = teams.filter((t) => t.id !== pendingDelete.id);
      const affected = lineupsUsingTeam(lineups, pendingDelete.id);
      const ok =
        affected.length > 0
          ? await setTeamsAndLineups(nextTeams, removeTeamFromLineups(lineups, pendingDelete.id))
          : await setTeams(nextTeams);
      if (ok) setStatusMessage(`Deleted "${pendingDelete.name}".`);
      return ok;
    }
    const nextLineups = lineups.filter((l) => l.id !== pendingDelete.id);
    const ok = await setLineups(nextLineups);
    if (ok) setStatusMessage(`Deleted "${pendingDelete.name}".`);
    return ok;
  };

  return (
    <GenshinShell
      title="My teams"
      panel="ground"
      actions={<PageGuide page="teams" state={pageState} canPoint={pageState === "data"} />}
    >
      <p className="-mt-2 mb-5 text-sm text-ink-2">
        Build 4-character teams and group them into Abyss or Stygian lineups. Only you can see them.
      </p>

      {!signedIn ? (
        <>
          <SignedOutBanner>
            Log in and upload your export to build teams and check endgame lineups.
          </SignedOutBanner>
          <div className="border border-dashed border-input bg-card px-5 py-8 text-center">
            <h2 className="font-display text-lg font-semibold text-foreground">Your teams show up here</h2>
            <p className="mx-auto mt-1.5 max-w-[46ch] text-sm text-ink-2">
              Save up to 20 teams from characters you own. Group 2 for Spiral Abyss or 3 for Stygian Onslaught to check
              for repeats and missing gear.
            </p>
          </div>
        </>
      ) : !data ? (
        <>
          <div className="mb-6 flex flex-col gap-3 border border-line bg-card p-4 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
              <p className="text-sm">Upload your export on the Genshin overview to start building teams.</p>
            </div>
            <Button asChild>
              <Link href="/genshin">Go to the Genshin overview</Link>
            </Button>
          </div>
          <div className="border border-dashed border-input bg-card px-5 py-8 text-center">
            <h2 className="font-display text-lg font-semibold text-foreground">No characters yet</h2>
            <p className="mx-auto mt-1.5 max-w-[46ch] text-sm text-ink-2">
              You&apos;ll pick from the characters in your latest upload. The page checks their weapon, artifacts and
              level.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                label="Show"
                guideTarget="teams-views"
                value={view}
                onChange={setView}
                className="max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>button]:min-h-11 max-sm:[&>button]:justify-center"
                options={[
                  { value: "teams", label: "Teams" },
                  { value: "lineups", label: "Lineups" },
                ]}
              />
              <span className="text-sm tabular-nums text-muted-foreground">
                {view === "teams"
                  ? `${teams.length} of ${MAX_TEAMS} teams`
                  : `${lineups.length} of ${MAX_LINEUPS} lineups`}
              </span>
            </div>

            {view === "teams" ? (
              <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
                <Button
                  type="button"
                  variant="outline"
                  data-guide="teams-suggest"
                  onClick={openSuggestTeam}
                  className="max-sm:min-h-11"
                >
                  Suggest a team
                </Button>
                <Button
                  type="button"
                  data-guide="teams-new"
                  onClick={openNewTeam}
                  disabled={!lock.offline && atTeamCap}
                  aria-describedby={!lock.offline && atTeamCap ? "teams-cap-note" : undefined}
                  {...lock.control}
                  className="max-sm:min-h-11"
                >
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  New team
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                onClick={openNewLineup}
                disabled={!lock.offline && (atLineupCap || teams.length === 0)}
                aria-describedby={
                  !lock.offline && atLineupCap
                    ? "lineups-cap-note"
                    : !lock.offline && lineupsNeedTeam && lineups.length > 0
                      ? "lineups-need-team-note"
                      : undefined
                }
                {...lock.control}
                className="max-sm:min-h-11"
              >
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                New lineup
              </Button>
            )}
          </div>

          <OfflineNote lock={lock} className="mb-4 mt-0" />

          {!lock.offline && view === "teams" && atTeamCap && (
            <p id="teams-cap-note" className="mb-4 text-sm text-muted-foreground">
              You&apos;ve reached the 20-team limit. Delete a team to make room.
            </p>
          )}
          {!lock.offline && view === "lineups" && atLineupCap && (
            <p id="lineups-cap-note" className="mb-4 text-sm text-muted-foreground">
              You&apos;ve reached the 10-lineup limit. Delete a lineup to make room.
            </p>
          )}
          {!lock.offline && lineupsNeedTeam && lineups.length > 0 && (
            <p id="lineups-need-team-note" className="mb-4 text-sm text-muted-foreground">
              Save a team in Teams first to create a new lineup.
            </p>
          )}

          {/* Kept mounted so screen readers reliably announce new status text. */}
          <div
            ref={statusRef}
            tabIndex={-1}
            role="status"
            aria-live="polite"
            className={cn(
              "outline-none",
              statusMessage
                ? "fade-up mb-4 border border-line bg-accent px-3.5 py-2.5 text-sm text-foreground"
                : "sr-only"
            )}
          >
            {statusMessage}
          </div>

          {view === "teams" ? (
            teams.length === 0 ? (
              <div className="border border-dashed border-input bg-card px-5 py-8 text-center">
                <h2 className="font-display text-lg font-semibold text-foreground">No teams yet</h2>
                <p className="mx-auto mt-1.5 max-w-[46ch] text-sm text-ink-2">
                  Build your first team from characters you own, or start with a KQM team suggestion.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={openSuggestTeam}
                    className="max-sm:min-h-11"
                  >
                    Suggest a team
                  </Button>
                  <Button
                    type="button"
                    onClick={openNewTeam}
                    {...lock.control}
                    className="max-sm:min-h-11"
                  >
                    New team
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {teams.map((team) => (
                  <TeamCard
                    key={team.id}
                    team={team}
                    data={data}
                    ownedKeys={ownedKeys}
                    travelerElement={travelerElement}
                    lock={lock}
                    onEdit={() => openEditTeam(team)}
                    onDelete={() => openDeleteTeam(team)}
                  />
                ))}
              </ul>
            )
          ) : lineups.length === 0 ? (
            <div className="border border-dashed border-input bg-card px-5 py-8 text-center">
              <h2 className="font-display text-lg font-semibold text-foreground">No lineups yet</h2>
              <p className="mx-auto mt-1.5 max-w-[46ch] text-sm text-ink-2">
                {teams.length > 0
                  ? "Group 2 saved teams for Spiral Abyss or 3 for Stygian Onslaught to catch repeated characters and missing gear."
                  : "Save a team in Teams first. Then group your teams here for Spiral Abyss or Stygian Onslaught."}
              </p>
              {teams.length > 0 ? (
                <Button
                  type="button"
                  onClick={openNewLineup}
                  {...lock.control}
                  className="mt-4 max-sm:min-h-11"
                >
                  New lineup
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setView("teams")}
                  className="mt-4 max-sm:min-h-11"
                >
                  Go to Teams
                </Button>
              )}
            </div>
          ) : (
            <ul className="space-y-4">
              {lineups.map((lineup) => (
                <LineupCard
                  key={lineup.id}
                  lineup={lineup}
                  teamsById={teamsById}
                  data={data}
                  ownedKeys={ownedKeys}
                  travelerElement={travelerElement}
                  lock={lock}
                  onEdit={() => openEditLineup(lineup)}
                  onDelete={() => openDeleteLineup(lineup)}
                />
              ))}
            </ul>
          )}

          <TeamSuggestionsDialog
            open={suggestDialogOpen}
            onOpenChange={(next) => {
              if (!next) currentVisit.current += 1;
              setSuggestDialogOpen(next);
            }}
            mode="teams"
            characters={endgameCharacters}
            travelerElement={travelerElement}
            savedTeams={teams}
            onSaveTeam={handleSaveTeam}
            onFailedAfterClose={() => reportFailure("team")}
            covered={ideaVisit !== null}
            editorResult={editorResult}
            onEditFirst={(draft, button) => {
              if (lock.offline || atTeamCap) return;
              editFirstRef.current = button;
              heldResult.current = null;
              setIdeaVisit(currentVisit.current);
              setEditingTeam(null);
              setTeamPrefill(draft);
              setTeamDialogOpen(true);
            }}
            onCloseFocus={restoreTriggerFocus}
          />

          <TeamEditorDialog
            open={teamDialogOpen}
            onOpenChange={(next) => {
              setTeamDialogOpen(next);
              if (!next) {
                setTeamPrefill(null);
                if (heldResult.current?.ok === false) reportFailure("team");
                heldResult.current = null;
                // ✕ and Escape close the team ideas underneath too.
                currentVisit.current += 1;
                setSuggestDialogOpen(false);
              }
            }}
            onBack={
              ideaVisit !== null
                ? () => {
                    setIdeaVisit(null);
                    setTeamDialogOpen(false);
                    setTeamPrefill(null);
                  }
                : undefined
            }
            initial={editingTeam}
            prefill={teamPrefill}
            characterKeys={ownedKeys}
            travelerElement={travelerElement}
            savedTeams={teams}
            onSave={async (team) => {
              const ok = await handleSaveTeam(team);
              if (ok && ideaVisit === currentVisit.current) reportToIdeas({ ok, name: team.name });
              return ok;
            }}
            onFailedAfterClose={() => {
              if (ideaVisit === currentVisit.current) reportToIdeas({ ok: false });
              else reportFailure("team");
            }}
            onCloseFocus={() => {
              const editFirst = editFirstRef.current;
              editFirstRef.current = null;
              if (heldResult.current) setEditorResult(heldResult.current);
              heldResult.current = null;
              if (!editFirst) restoreTriggerFocus();
              // Closing everything unmounts this button, and the team ideas put focus back on the page.
              else if (editFirst.isConnected) editFirst.focus({ preventScroll: true });
            }}
          />

          <LineupEditorDialog
            open={lineupDialogOpen}
            onOpenChange={setLineupDialogOpen}
            initial={editingLineup}
            teams={teams}
            onSave={handleSaveLineup}
            onFailedAfterClose={() => reportFailure("lineup")}
            onCloseFocus={restoreTriggerFocus}
          />

          <DeleteConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            target={pendingDelete?.snapshot ?? null}
            onConfirm={handleConfirmDelete}
            onFailedAfterClose={() => reportFailure("changes")}
            onAfterDeleteFocus={() => statusRef.current?.focus()}
            onCancelFocus={restoreTriggerFocus}
          />
        </>
      )}
    </GenshinShell>
  );
}
