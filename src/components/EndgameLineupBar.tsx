"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { setRememberedTabState } from "@/hooks/useRememberedState";
import {
  formatNameList,
  MAX_LINEUPS,
  MAX_TEAMS,
  pickedLineupStatus,
  type EndgamePickedTeam,
  type LineupMode,
  type PickedLineupStatus,
  type SavedLineup,
  type SavedTeam,
} from "@/lib/genshin/teams";
import { NOT_CONFIRMED } from "@/lib/offline";
import { cn } from "@/lib/utils";

const BATTLEFIELD = "Battlefield ";

/** "First half and Second half", "Battlefield 3", "Battlefields 1 and 3" */
function slotNames(labels: string[]): string {
  if (labels.length > 1 && labels.every((label) => label.startsWith(BATTLEFIELD))) {
    return `Battlefields ${formatNameList(labels.map((label) => label.slice(BATTLEFIELD.length)))}`;
  }
  return formatNameList(labels);
}

/**
 * Saves a floor's or season's picked teams as one lineup, once each half or boss has a team
 * (Phase 14 step 6; picks 1A, 2A and 3A from `.mockups/endgame-save-lineup-final.html`).
 * Show it only after a first pick.
 */
export default function EndgameLineupBar({
  title,
  mode,
  slots,
  picks,
  baseName,
  savedTeams,
  lineups,
  saveBusy,
  onSave,
  className,
}: {
  /** What the lineup is for ("Floor 12"), naming the group for screen readers */
  title: string;
  mode: LineupMode;
  slots: { slotKey: string; label: string }[];
  picks: Record<string, EndgamePickedTeam>;
  baseName: string;
  savedTeams: SavedTeam[];
  lineups: SavedLineup[];
  /** A save from this page is on its way */
  saveBusy: boolean;
  onSave: () => Promise<boolean>;
  className?: string;
}) {
  const lock = useOfflineLock();
  const reasonId = useId();
  // The lists change as soon as a save starts, so the words from before it stay until it's done.
  const [savingAs, setSavingAs] = useState<PickedLineupStatus | null>(null);
  const [errorFor, setErrorFor] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const savedRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  const slotPicks = slots.map((slot) => picks[slot.slotKey] as EndgamePickedTeam | undefined);
  const now = pickedLineupStatus({ mode, baseName, picks: slotPicks, savedTeams, lineups });
  const status = savingAs ?? now;
  const saving = savingAs !== null;
  const picksKey = slotPicks.map((pick) => pick?.members.join(",") ?? "").join("|");
  const every = slots.length === 2 ? "both" : "all three";
  const box = "border bg-card px-3.5 py-3";

  if (status.empty.length > 0) {
    const labels = status.empty.map((i) => slots[i].label);
    const where = mode === "abyss" ? `the ${labels[0].toLowerCase()}` : slotNames(labels);
    return (
      <p className={cn(box, "border-dashed border-input text-[13px] text-ink-2", className)}>
        {labels.length > 1 ? "Pick teams for" : "Pick a team for"} {where} to save {every} as a lineup.
      </p>
    );
  }

  if (status.saved) {
    return (
      <div
        role="group"
        aria-label={`${title} lineup`}
        className={cn(box, "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-gold", className)}
      >
        <div
          ref={savedRef}
          tabIndex={-1}
          className="min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <p className="text-sm font-bold text-gold">
            <span aria-hidden="true">✓ </span>Saved as a lineup
          </p>
          <p className="break-words text-xs text-ink-2">{status.saved.name}</p>
        </div>
        <Link
          href="/genshin/teams"
          onClick={() => setRememberedTabState({ "teams:view": "lineups" })}
          className="inline-flex min-h-9 items-center rounded-sm px-2 text-xs font-bold text-gold underline underline-offset-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
        >
          Open in My teams
        </Link>
      </div>
    );
  }

  const reason = saving
    ? null
    : status.samePair
      ? `${slotNames(status.samePair.map((i) => slots[i].label))} have the same 4 characters. Change one team to save a lineup.`
      : lineups.length >= MAX_LINEUPS
        ? `You've reached the ${MAX_LINEUPS}-lineup limit. Delete a lineup in My teams to make room.`
        : savedTeams.length + status.newTeams > MAX_TEAMS
          ? `This saves ${status.newTeams} new ${status.newTeams === 1 ? "team" : "teams"}, but you have ${savedTeams.length} of ${MAX_TEAMS}. Delete a team in My teams to make room.`
          : null;
  const locked = reason !== null;

  const notes: string[] = [];
  if (status.newTeams > 0) {
    const which =
      status.newTeams === slots.length ? `${every} teams` : status.newTeams === 1 ? "1 team" : `${status.newTeams} teams`;
    notes.push(`Also saves ${which} to My teams.`);
  }
  if (status.repeated > 0) {
    notes.push(`The lineup will flag the repeated ${status.repeated === 1 ? "character" : "characters"}.`);
  }

  const save = async () => {
    if (locked || saveBusy || saving || lock.offline) return;
    setErrorFor(null);
    setSavingAs(now);
    const ok = await onSave();
    setSavingAs(null);
    if (!ok) setErrorFor(picksKey);
    requestAnimationFrame(() => {
      // Only if they're still here: a slow save mustn't pull someone back from another part of the page.
      const at = document.activeElement;
      if (at === document.body || at === buttonRef.current) (ok ? savedRef : errorRef).current?.focus();
    });
  };

  return (
    <div
      role="group"
      aria-label={`${title} lineup`}
      className={cn(box, "flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-gold", className)}
    >
      <div className="min-w-0 flex-[1_1_230px]">
        <p className="text-sm font-bold text-foreground">{every === "both" ? "Both" : "All three"} teams picked</p>
        {locked ? (
          <p id={reasonId} className="text-xs text-ink-2">
            {reason}
          </p>
        ) : (
          <>
            <p className="text-xs text-ink-2">Name: {status.name}. You can rename it in My teams.</p>
            {notes.length > 0 && <p className="text-xs text-ink-2">{notes.join(" ")}</p>}
          </>
        )}
        {!locked && (
          <OfflineNote lock={lock} className="mt-1">
            {saving ? NOT_CONFIRMED : "You're offline. Saving needs a connection."}
          </OfflineNote>
        )}
        {errorFor === picksKey && !locked && !lock.offline && (
          <p
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mt-1 rounded-sm text-xs font-bold text-danger-text outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Couldn&apos;t save your lineup. Check your connection and try again.
          </p>
        )}
      </div>
      <Button
        ref={buttonRef}
        type="button"
        onClick={save}
        // Not `disabled`, which would drop the keyboard focus and hide the reason.
        aria-disabled={locked || saving || saveBusy || undefined}
        aria-describedby={locked ? reasonId : undefined}
        className={cn(
          "max-sm:min-h-11 max-sm:w-full",
          locked &&
            "cursor-not-allowed border border-dashed border-input bg-muted text-ink-2 hover:bg-muted hover:text-ink-2",
          !locked && (saving || saveBusy) && "cursor-default opacity-80",
        )}
        {...(locked ? {} : lock.control)}
      >
        {saving ? "Saving…" : "Save as a lineup"}
      </Button>
    </div>
  );
}
