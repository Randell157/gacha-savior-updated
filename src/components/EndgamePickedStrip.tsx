"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import OfflineNote from "@/components/OfflineNote";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import type { EndgameCharacter } from "@/lib/genshin/endgame";
import {
  characterIdentity,
  formatNameList,
  isTeamSaved,
  TEAM_READY_LEVEL,
  type EndgamePickedTeam,
  type SavedTeam,
} from "@/lib/genshin/teams";
import { characterPageName, getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { NOT_CONFIRMED } from "@/lib/offline";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn, ownEntry } from "@/lib/utils";

/**
 * Compact picked-team strip rendered at the top of an Abyss half (or twice
 * side-by-side on merged Floor 11) and Stygian boss card (Phase 14 Step 5, pick 2A).
 */
export default function EndgamePickedStrip({
  label,
  clearTargetLabel,
  pick,
  characters,
  otherPickedBySlot,
  slotLabelMap,
  savedTeams,
  atTeamCap,
  saving,
  saveBusy,
  onSaveTeam,
  onClear,
}: {
  label: string;
  clearTargetLabel: string;
  pick: EndgamePickedTeam | null;
  characters: EndgameCharacter[];
  otherPickedBySlot: { slotKey: string; members: string[] }[];
  slotLabelMap: Record<string, string>;
  savedTeams: SavedTeam[];
  atTeamCap: boolean;
  saving?: boolean;
  saveBusy?: boolean;
  onSaveTeam: () => Promise<boolean>;
  onClear: () => void;
}) {
  // Every rendered strip creates its own offline-lock and cap-note IDs so duplicate IDs never appear across cards.
  const capNoteId = useId();
  const stripLock = useOfflineLock();
  const [errorForSig, setErrorForSig] = useState<string | null>(null);
  const savedRef = useRef<HTMLSpanElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  if (!pick) {
    return (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-dashed border-input bg-background px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">No team picked yet</span>
      </div>
    );
  }

  const pickSig = `${pick.archetypeId}:${pick.members.join(",")}`;
  const saveError =
    errorForSig === pickSig ? "Couldn't save your team. Check your connection and try again." : "";

  const handleSave = async () => {
    setErrorForSig(null);
    const ok = await onSaveTeam();
    if (ok) {
      requestAnimationFrame(() => savedRef.current?.focus());
    } else {
      setErrorForSig(pickSig);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  const charById = new Map(characters.map((c) => [characterIdentity(c.key), c]));
  const isSaved = isTeamSaved(pick.members, savedTeams);

  // Build exact named overlap sentences grouped by other slot label.
  // How many picked teams each repeated character is on, this one included.
  const repeatsById = new Map<string, number>();
  const overlapSentences: string[] = [];
  for (const other of otherPickedBySlot) {
    const otherSet = new Set(other.members.map(characterIdentity));
    const sharedNames: string[] = [];
    for (const key of pick.members) {
      const id = characterIdentity(key);
      if (otherSet.has(id)) {
        repeatsById.set(id, (repeatsById.get(id) ?? 1) + 1);
        sharedNames.push(characterPageName(key));
      }
    }
    if (sharedNames.length > 0) {
      const verb = sharedNames.length === 1 ? "is" : "are";
      const where = slotLabelMap[other.slotKey] ?? other.slotKey;
      overlapSentences.push(`${formatNameList(sharedNames)} ${verb} also picked for ${where}.`);
    }
  }

  return (
    <div className="mb-3 border border-gold bg-background px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">{label}</span>
          <strong className="ml-2 text-[13px] text-foreground">{pick.name}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saving ? (
            <button
              type="button"
              disabled
              className="inline-flex min-h-9 items-center rounded-sm px-2 text-xs font-bold text-gold max-sm:min-h-11"
            >
              Saving…
            </button>
          ) : isSaved ? (
            <span
              ref={savedRef}
              tabIndex={-1}
              className="inline-flex min-h-9 items-center gap-1 rounded-sm text-xs font-bold text-gold outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
            >
              <span aria-hidden="true">✓ </span>Saved to My teams
            </span>
          ) : stripLock.offline ? (
            <button
              type="button"
              className="inline-flex min-h-9 items-center rounded-sm border border-dashed border-input px-2.5 text-xs font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
              {...stripLock.control}
            >
              Save to My teams
            </button>
          ) : atTeamCap ? (
            <button
              type="button"
              aria-disabled="true"
              aria-describedby={capNoteId}
              className="inline-flex min-h-9 cursor-not-allowed items-center rounded-sm border border-dashed border-input bg-muted px-2.5 text-xs font-semibold text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
            >
              Save to My teams
            </button>
          ) : (
            <button
              type="button"
              disabled={saveBusy}
              onClick={handleSave}
              className="inline-flex min-h-9 items-center rounded-sm px-2 text-xs font-bold text-gold underline underline-offset-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
            >
              Save to My teams
            </button>
          )}
          <button
            type="button"
            aria-label={`Clear ${clearTargetLabel} pick`}
            onClick={() => {
              setErrorForSig(null);
              onClear();
            }}
            className="inline-flex min-h-9 items-center rounded-sm px-2 text-xs font-bold text-ink-2 underline decoration-line underline-offset-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
          >
            Clear
          </button>
        </div>
      </div>

      <ul className="mt-2 flex flex-wrap items-center gap-2">
        {pick.members.map((key) => {
          const id = characterIdentity(key);
          const char = charById.get(id);
          const name = characterPageName(key);
          const elClass = char?.element ? ownEntry(ELEMENT_CLASS, char.element) : undefined;
          const portrait = getCharacterPortrait(key);
          const repeatCount = repeatsById.get(id) ?? 1;
          const low = char !== undefined && char.level < TEAM_READY_LEVEL;
          return (
            <li key={key} className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
              <span
                className={cn(
                  "relative h-[34px] w-[34px] shrink-0 overflow-hidden rounded-br-[6px] border bg-art",
                  rarityEdge(getCharacterRarity(key)),
                  elClass && [elClass, "el-glow"],
                )}
              >
                <Image
                  src={portrait}
                  alt=""
                  fill
                  sizes="34px"
                  unoptimized={isSmallIcon(portrait)}
                  className="object-cover"
                />
                {elClass && <span aria-hidden="true" className="ornament el-pip absolute left-0.5 top-0.5 !h-[6px] !w-[6px] !shadow-none" />}
                {repeatCount > 1 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute right-0.5 top-0.5 inline-grid min-w-[16px] place-items-center rounded-[2px] border border-danger-text bg-card px-0.5 text-[10px] font-bold leading-none text-danger-text"
                    >
                      {repeatCount}×
                    </span>
                    <span className="sr-only">repeated character</span>
                  </>
                )}
                {low && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 right-0.5 inline-grid min-w-[14px] place-items-center rounded-[2px] border border-gold bg-card px-0.5 text-[10px] font-bold leading-none text-gold"
                    >
                      !
                    </span>
                    <span className="sr-only">below level {TEAM_READY_LEVEL}</span>
                  </>
                )}
              </span>
              <span>{name}</span>
            </li>
          );
        })}
      </ul>

      {atTeamCap && !isSaved && !stripLock.offline && (
        <p id={capNoteId} className="mt-2 text-xs text-ink-2">
          You&apos;ve reached the 20-team limit. Delete a team in My teams to make room.
        </p>
      )}
      {(saving || !isSaved) && (
        <OfflineNote lock={stripLock} className="mt-2">
          {saving ? NOT_CONFIRMED : "You're offline. Saving needs a connection."}
        </OfflineNote>
      )}
      {!isSaved && saveError && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="mt-2 rounded-sm text-xs font-bold text-danger-text outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {saveError}
        </p>
      )}
      {overlapSentences.length > 0 && (
        <p className="mt-2 text-xs font-bold text-danger-text">{overlapSentences.join(" ")}</p>
      )}
    </div>
  );
}
