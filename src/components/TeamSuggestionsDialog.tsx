"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftRight, ExternalLink } from "lucide-react";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import CharacterGrid from "@/components/CharacterGrid";
import CharacterPicker from "@/components/CharacterPicker";
import OfflineNote from "@/components/OfflineNote";
import { TermGuideRow } from "@/components/TeamTermGuide";
import ToggleSwitch from "@/components/ToggleSwitch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { setRememberedTabState } from "@/hooks/useRememberedState";
import { useStillOpen } from "@/hooks/useStillOpen";
import type { EndgameCharacter } from "@/lib/genshin/endgame";
import { isTravelerKey } from "@/lib/genshin/equipment";
import { TEAM_CATALOG } from "@/lib/genshin/teamCatalog";
import {
  applyEndgamePickedMembers,
  characterIdentity,
  computeSuggestionOverlaps,
  findCommunityTerms,
  isCustomPick,
  isKqmInfographicUrl,
  isKqmSourceUrl,
  isNoGuideYet,
  isSamePick,
  isTeamSaved,
  makeSquadId,
  matchEndgameTeams,
  MAX_TEAMS,
  ownedByCharacterIdentity,
  swapFlexMember,
  TEAM_READY_LEVEL,
  type EndgamePickedTeam,
  type MatchedEndgameTeam,
  type ResolvedTeamMember,
  type SavedTeam,
  type SuggestionOverlaps,
} from "@/lib/genshin/teams";
import { characterPageName, getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { NOT_CONFIRMED } from "@/lib/offline";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn, ownEntry } from "@/lib/utils";

export interface EndgamePickSlotOption {
  slotKey: string;
  /** Short toggle label for merged floors ("First half", "Second half") */
  shortLabel: string;
  /** Full button label for single-slot cards ("Pick for First half", "Pick for Battlefield 1") */
  fullLabel: string;
  /** Text shown when already picked ("Picked for First half", "First half") */
  pickedLabel: string;
}

export interface TeamSuggestionDraft {
  name: string;
  slots: string[];
}

/** How a save from the team editor opened over this dialog ended */
export type EditorResult = { ok: true; name: string } | { ok: false };

const SAVE_FAILED = "Couldn't save your team. Check your connection and try again.";

interface CommonProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  characters: EndgameCharacter[];
  travelerElement: string | null;
  savedTeams: SavedTeam[];
  onSaveTeam: (team: SavedTeam) => Promise<boolean>;
  /** A save failed after the dialog was closed, so the page has to say so */
  onFailedAfterClose: () => void;
  onCloseFocus: () => void;
}

interface EndgameProps extends CommonProps {
  mode: "endgame";
  clickedKey: string;
  subtitle: string;
  suggestedElements: string[];
  /** Label describing where other picks live ("First half", "other battlefields", etc.) */
  otherContextLabel: string;
  /** Other picked teams in the same floor or Stygian season for exact named repeats */
  otherPickedBySlot: { slotKey: string; members: string[] }[];
  slotLabelMap: Record<string, string>;
  /** One option for normal halves/bosses, two options on merged Floor 11 */
  pickSlotOptions: EndgamePickSlotOption[];
  /** Current picks map (slotKey -> EndgamePickedTeam) for active toggle state */
  currentPicks: Record<string, EndgamePickedTeam>;
  /** Called when picking or toggling a team for a slot; clears `moveFromSlotKey` if moving on merged floor */
  onPickTeam: (slotKey: string, team: EndgamePickedTeam | null, moveFromSlotKey?: string) => void;
  /** Called when a flex swap modifies an already-picked card, with the slot it's picked for, so that strip updates live */
  onUpdatePickedMembers: (slotKey: string, members: string[]) => void;
}

interface TeamsProps extends CommonProps {
  mode: "teams";
  /** The team editor is open over this dialog, which stays mounted so going back finds everything as it was */
  covered: boolean;
  /** That editor's last save, for the status line; a new object for each one */
  editorResult: EditorResult | null;
  onEditFirst: (draft: TeamSuggestionDraft, button: HTMLElement) => void;
}

export type TeamSuggestionsDialogProps = EndgameProps | TeamsProps;

/**
 * Shared KQM team-suggestions dialog (Phase 14 Step 5; picks 1A, 4A, 5A):
 * centered Codex dialog from `sm` up, full-width bottom sheet on phones
 * (no fake drag handle, sticky header, safe-area bottom padding).
 */
export default function TeamSuggestionsDialog(props: TeamSuggestionsDialogProps) {
  const { open, onOpenChange, onCloseFocus } = props;
  const sessionKey =
    props.mode === "endgame"
      ? `endgame-${props.clickedKey}-${props.subtitle}-${props.pickSlotOptions.map((o) => o.slotKey).join(",")}`
      : "teams-suggest";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[680px]",
          // Full-width bottom sheet on phones (pick 5A, critique #13: no fake handle, bottom slide, safe-area padding)
          "max-sm:inset-x-0 max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]",
          props.mode === "teams" && props.covered && "invisible",
          "max-sm:data-[state=closed]:slide-out-to-bottom-4 max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=closed]:slide-out-to-top-0 max-sm:data-[state=open]:slide-in-from-bottom-4 max-sm:data-[state=open]:slide-in-from-left-0 max-sm:data-[state=open]:slide-in-from-top-0",
        )}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onCloseFocus();
        }}
      >
        {open && <SuggestionsBody key={sessionKey} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function SuggestionsBody(props: TeamSuggestionsDialogProps) {
  const lock = useOfflineLock();
  const stillOpen = useStillOpen();
  const isEndgame = props.mode === "endgame";
  const controlledSlotKeys = isEndgame ? props.pickSlotOptions.map((o) => o.slotKey) : [];

  const [pickedKey, setPickedKey] = useState<string | null>(
    props.mode === "endgame" ? props.clickedKey : null,
  );
  const [hideRepeats, setHideRepeats] = useState(false);
  // Cards swapped while the repeat filter is on stay until it's switched again, so a swap never makes its own card vanish.
  const [keptVisible, setKeptVisible] = useState<ReadonlySet<string>>(new Set());
  // Keep manual flex slot swaps per archetype id; never re-sort open cards when swapping.
  const [overrides, setOverrides] = useState<Record<string, Record<number, string>>>({});
  // The slot each card (by archetype id) was last picked for or edited in, for merged floors.
  const cardSlots = useRef<Record<string, string | undefined>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [showOpenTeamsLink, setShowOpenTeamsLink] = useState(false);
  const [saveError, setSaveError] = useState("");
  const editorResult = props.mode === "teams" ? props.editorResult : null;
  const [shownResult, setShownResult] = useState(editorResult);
  if (editorResult !== shownResult) {
    setShownResult(editorResult);
    if (editorResult) {
      setStatusMessage(editorResult.ok ? `Saved "${editorResult.name}".` : "");
      setSaveError(editorResult.ok ? "" : SAVE_FAILED);
    }
  }
  /** Each card's "Saved to My teams" text, by archetype id */
  const savedNotes = useRef(new Map<string, HTMLElement>());
  const errorRef = useRef<HTMLParagraphElement>(null);

  const ownedKeys = useMemo(() => props.characters.map((c) => c.key), [props.characters]);
  const charById = useMemo(() => ownedByCharacterIdentity(props.characters), [props.characters]);

  // Deduplicated characters picked on the other half/battlefields (Traveler counted once).
  const otherPickedKeys = useMemo(() => {
    if (!isEndgame) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const other of props.otherPickedBySlot) {
      for (const k of other.members) {
        const id = characterIdentity(k);
        if (seen.has(id)) continue;
        seen.add(id);
        out.push(k);
      }
    }
    return out;
  }, [isEndgame, props]);

  // Freeze initial matched order per active character while dialog stays open (critique #3).
  const [frozenSuggestions, setFrozenSuggestions] = useState<{
    forKey: string | null;
    items: MatchedEndgameTeam[];
    travelerUnpicked: boolean;
  }>(() => {
    if (props.mode === "endgame") {
      const res = matchEndgameTeams({
        clickedKey: props.clickedKey,
        suggestedElements: props.suggestedElements,
        characters: props.characters,
        catalog: TEAM_CATALOG.teams,
        otherPickedKeys: otherPickedKeys,
      });
      const restored = applyEndgamePickedMembers(
        res.suggestions,
        props.currentPicks,
        controlledSlotKeys,
        props.suggestedElements,
        props.characters,
        TEAM_READY_LEVEL,
        props.clickedKey,
      );
      return { forKey: props.clickedKey, items: restored, travelerUnpicked: res.travelerUnpicked };
    }
    return { forKey: null, items: [], travelerUnpicked: false };
  });

  const selectBuildAround = (nextKey: string | null) => {
    setPickedKey(nextKey);
    setOverrides({});
    setSaveError("");
    setStatusMessage("");
    setShowOpenTeamsLink(false);
    if (!nextKey) {
      setFrozenSuggestions({ forKey: null, items: [], travelerUnpicked: false });
      return;
    }
    const res = matchEndgameTeams({
      clickedKey: nextKey,
      suggestedElements: [],
      characters: props.characters,
      catalog: TEAM_CATALOG.teams,
    });
    setFrozenSuggestions({ forKey: nextKey, items: res.suggestions, travelerUnpicked: res.travelerUnpicked });
  };

  const activeKey = isEndgame ? props.clickedKey : pickedKey;
  const activeName = activeKey ? characterPageName(activeKey) : "";
  const atTeamCap = props.savedTeams.length >= MAX_TEAMS;
  const noGuide = activeKey ? isNoGuideYet(activeKey, props.travelerElement, TEAM_CATALOG.noGuideYet) : false;

  // The notice about picking an element already says why there are no teams.
  const travelerNeedsElement =
    activeKey !== null && isTravelerKey(activeKey) && frozenSuggestions.travelerUnpicked && frozenSuggestions.items.length === 0;

  const resolveCurrentMembers = (matched: MatchedEndgameTeam): ResolvedTeamMember[] => {
    const cardOverrides = overrides[matched.archetype.id];
    if (!cardOverrides) return matched.members;
    return matched.members.map((member, idx) => {
      const swapKey = cardOverrides[idx];
      return (swapKey && swapFlexMember(member, swapKey, charById)) || member;
    });
  };

  const computeOverlaps = (memberKeys: string[], archetypeId: string): SuggestionOverlaps => {
    if (!isEndgame) return { ids: new Map(), sentences: [], otherPickedIds: new Set() };
    return computeSuggestionOverlaps({
      memberKeys,
      archetypeId,
      otherPickedBySlot: props.otherPickedBySlot,
      currentPicks: props.currentPicks,
      controlledSlotKeys,
      slotLabelMap: props.slotLabelMap,
      displayName: characterPageName,
    });
  };

  const handleSwap = (matched: MatchedEndgameTeam, slotIdx: number, nextKey: string) => {
    const before = resolveCurrentMembers(matched);
    const next = swapFlexMember(before[slotIdx], nextKey, charById);
    if (!next) return;
    const membersBefore = before.map((m) => m.key);
    const currentMembers = membersBefore.map((key, i) => (i === slotIdx ? next.key : key));
    setOverrides((prev) => ({
      ...prev,
      [matched.archetype.id]: { ...(prev[matched.archetype.id] ?? {}), [slotIdx]: next.key },
    }));
    if (hideRepeats) setKeptVisible((prev) => new Set(prev).add(matched.archetype.id));
    setSaveError("");
    setShowOpenTeamsLink(false);
    setStatusMessage(
      `${next.flexLabel} is now ${characterPageName(next.key)}, level ${next.level}.${isCustomPick(next) ? " Your pick." : ""}`,
    );
    // Live-sync picked strip if this team is currently picked (owner decision A2).
    if (isEndgame) {
      const pickedFor = props.pickSlotOptions
        .map((s) => s.slotKey)
        .filter((key) => isSamePick(props.currentPicks[key], matched.archetype.id, membersBefore));
      // A swap can make both halves the same team; later swaps keep changing only the half it began with.
      const editing = cardSlots.current[matched.archetype.id];
      const slotKey = editing && pickedFor.includes(editing) ? editing : pickedFor[0];
      if (slotKey) {
        cardSlots.current[matched.archetype.id] = slotKey;
        props.onUpdatePickedMembers(slotKey, currentMembers);
      }
    }
  };

  const handleSave = async (matched: MatchedEndgameTeam, memberKeys: string[]) => {
    if (lock.offline || atTeamCap || savingId) return;
    if (isTeamSaved(memberKeys, props.savedTeams)) return;
    setSavingId(matched.archetype.id);
    setSaveError("");
    const ok = await props.onSaveTeam({
      id: makeSquadId("team"),
      name: matched.archetype.name,
      slots: memberKeys,
    });
    if (!stillOpen.current) {
      if (!ok) props.onFailedAfterClose();
      return;
    }
    setSavingId(null);
    if (ok) {
      setStatusMessage(isEndgame ? "Saved to My teams." : `Saved "${matched.archetype.name}".`);
      setShowOpenTeamsLink(isEndgame);
      // The clicked Save button turns into plain "Saved to My teams" text. Focus goes there, so the player stays on
      // that card; the status line above is still read out.
      const cardId = matched.archetype.id;
      requestAnimationFrame(() => savedNotes.current.get(cardId)?.focus({ preventScroll: true }));
    } else {
      setSaveError(SAVE_FAILED);
      requestAnimationFrame(() => {
        errorRef.current?.scrollIntoView({ block: "nearest" });
        errorRef.current?.focus();
      });
    }
  };

  const handleToggleRepeats = (next: boolean) => {
    setHideRepeats(next);
    setKeptVisible(new Set());
    setShowOpenTeamsLink(false);
    if (!next) {
      setStatusMessage("Repeat filter off.");
      return;
    }
    const hidden = frozenSuggestions.items.filter((item) => {
      const keys = resolveCurrentMembers(item).map((m) => m.key);
      return computeOverlaps(keys, item.archetype.id).ids.size > 0;
    }).length;
    setStatusMessage(`${hidden} ${hidden === 1 ? "team" : "teams"} hidden.`);
  };

  const handlePickSlot = (slot: EndgamePickSlotOption, matched: MatchedEndgameTeam, memberKeys: string[]) => {
    if (!isEndgame) return;
    const isAlreadyHere = isSamePick(props.currentPicks[slot.slotKey], matched.archetype.id, memberKeys);
    if (isAlreadyHere) {
      props.onPickTeam(slot.slotKey, null);
      setStatusMessage(`Cleared ${slot.shortLabel} pick.`);
      setShowOpenTeamsLink(false);
      return;
    }
    // On merged Floor 11, move the pick from the other half automatically if this very team is there.
    const moveFrom = props.pickSlotOptions.find(
      (o) => o.slotKey !== slot.slotKey && isSamePick(props.currentPicks[o.slotKey], matched.archetype.id, memberKeys),
    );
    cardSlots.current[matched.archetype.id] = slot.slotKey;
    props.onPickTeam(
      slot.slotKey,
      { archetypeId: matched.archetype.id, name: matched.archetype.name, members: memberKeys },
      moveFrom?.slotKey,
    );
    setStatusMessage(
      moveFrom
        ? `Moved ${matched.archetype.name} to ${slot.shortLabel}.`
        : `Picked ${matched.archetype.name} for ${slot.shortLabel}.`,
    );
    setShowOpenTeamsLink(false);
  };

  // Build visible groups (only hide overlapping cards when hideRepeats is on and there are other picks).
  const decorated = frozenSuggestions.items.map((item) => {
    const members = resolveCurrentMembers(item);
    const memberKeys = members.map((m) => m.key);
    const overlaps = computeOverlaps(memberKeys, item.archetype.id);
    return { item, members, memberKeys, overlaps };
  });
  const shouldFilter = isEndgame && hideRepeats && otherPickedKeys.length > 0;
  const visible = shouldFilter
    ? decorated.filter((d) => d.overlaps.ids.size === 0 || keptVisible.has(d.item.archetype.id))
    : decorated;
  const hiddenCount = decorated.length - visible.length;
  const fitsList = isEndgame ? visible.filter((d) => d.item.fitsSuggestedElements) : visible;
  const otherList = isEndgame ? visible.filter((d) => !d.item.fitsSuggestedElements) : [];

  return (
    <>
      <DialogHeader className="shrink-0 border-b border-line/55 bg-card px-4 pb-3 pt-3.5 pr-12 text-left sm:px-5">
        <DialogTitle className="font-display text-lg font-semibold leading-snug tracking-[0.02em]">
          {isEndgame ? `Team ideas for ${activeName}` : "Suggest a team"}
        </DialogTitle>
        <DialogDescription className="text-[13px] text-ink-2">
          {isEndgame
            ? props.subtitle
            : "Pick a character you own to see KQM team ideas from your latest upload."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto px-4 pb-5 pt-3 sm:px-5">
        {!isEndgame && (
          <div className="mb-3 flex flex-wrap items-center gap-2 border border-line bg-background px-3 py-2">
            <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">
              Build around
            </span>
            {activeKey ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                <span
                  className={cn(
                    "relative h-8 w-8 shrink-0 overflow-hidden rounded-br-[6px] border bg-art",
                    rarityEdge(getCharacterRarity(activeKey)),
                  )}
                >
                  <Image
                    src={getCharacterPortrait(activeKey)}
                    alt=""
                    fill
                    sizes="32px"
                    unoptimized={isSmallIcon(getCharacterPortrait(activeKey))}
                    className="object-cover"
                  />
                </span>
                {activeName}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">No character selected</span>
            )}
            <CharacterPicker
              value={activeKey}
              characterKeys={ownedKeys}
              onChange={selectBuildAround}
              clearLabel={activeKey ? "Clear" : undefined}
              trigger={
                <Button type="button" variant="outline" size="sm" className="ml-auto max-sm:min-h-11">
                  {activeKey ? "Change character" : "Choose character"}
                </Button>
              }
            />
          </div>
        )}

        {activeKey && (
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            We picked these by hand from KeqingMains guides and infographics and matched them to your latest upload. They
            are not game data.
          </p>
        )}

        {isEndgame && otherPickedKeys.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-line/65 bg-background px-3 py-2 text-xs">
            <span className="text-ink-2">
              Already picked on {props.otherContextLabel}:{" "}
              <strong className="text-foreground">
                {otherPickedKeys.map((k) => characterPageName(k)).join(", ")}
              </strong>
            </span>
            <ToggleSwitch checked={hideRepeats} onChange={handleToggleRepeats}>
              Hide teams with repeats
            </ToggleSwitch>
          </div>
        )}

        {frozenSuggestions.travelerUnpicked && (
          <div className="mb-3 border border-line bg-background px-3 py-2 text-xs leading-relaxed text-ink-2">
            Your Traveler has no element picked, so Traveler teams are hidden. Pick an element on the{" "}
            <Link
              href="/genshin/characters/Traveler"
              className="font-bold text-gold underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Traveler page
            </Link>
            .
          </div>
        )}

        <OfflineNote lock={lock} className="mb-3 mt-0">
          {savingId
            ? NOT_CONFIRMED
            : isEndgame
              ? "You're offline. Saving to My teams needs a connection."
              : "You're offline. Saving and editing need a connection."}
        </OfflineNote>

        {saveError && (
          <p
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mb-3 rounded-sm border border-danger-text bg-background px-3 py-2 text-xs font-semibold text-danger-text outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {saveError}
          </p>
        )}

        {/* Kept mounted so screen readers reliably announce swaps, repeat filter changes, picks, and saves */}
        <div
          role="status"
          aria-live="polite"
          className={cn(
            statusMessage
              ? "mb-3 flex flex-wrap items-center justify-between gap-2 border border-gold bg-accent px-3 py-2 text-xs text-foreground"
              : "sr-only",
          )}
        >
          <span>{statusMessage}</span>
          {showOpenTeamsLink && statusMessage && (
            <Link
              href="/genshin/teams"
              onClick={() => setRememberedTabState({ "teams:view": "teams" })}
              className="inline-flex min-h-8 items-center font-bold text-gold underline underline-offset-2 hover:text-foreground max-sm:min-h-11"
            >
              Open My teams
            </Link>
          )}
        </div>

        {shouldFilter && hiddenCount > 0 && visible.length > 0 && (
          <p className="mb-2 text-xs text-muted-foreground">
            {hiddenCount} {hiddenCount === 1 ? "team" : "teams"} hidden by repeat filter.
          </p>
        )}

        {noGuide && decorated.length > 0 && (
          <div className="mb-3 border border-line bg-background px-3 py-2 text-xs leading-relaxed text-ink-2">
            No KQM guide or infographic for {activeName} yet. Showing teams where {activeName} fits as a teammate.
          </div>
        )}

        {!activeKey ? (
          <div className="border border-dashed border-input bg-background px-4 py-8 text-center">
            <h3 className="font-display text-base font-semibold text-foreground">Pick a character to start</h3>
            <p className="mx-auto mt-1.5 max-w-[44ch] text-sm text-ink-2">
              Pick a character above to see KQM team ideas built from characters you own.
            </p>
          </div>
        ) : noGuide && decorated.length === 0 ? (
          <div className="border border-dashed border-input bg-background px-4 py-8 text-center">
            <h3 className="font-display text-base font-semibold text-foreground">
              No KQM guide or infographic for {activeName} yet.
            </h3>
            <p className="mx-auto mt-1.5 max-w-[44ch] text-sm text-ink-2">
              When a KeqingMains guide or infographic comes out, team ideas for {activeName} will show up here.
            </p>
          </div>
        ) : travelerNeedsElement ? null : decorated.length === 0 ? (
          <div className="border border-dashed border-input bg-background px-4 py-8 text-center">
            <h3 className="font-display text-base font-semibold text-foreground">No matching teams yet</h3>
            <p className="mx-auto mt-1.5 max-w-[44ch] text-sm text-ink-2">
              None of our KQM teams for {activeName} fit the characters in your latest upload.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="border border-dashed border-input bg-background px-4 py-8 text-center">
            <h3 className="font-display text-base font-semibold text-foreground">Every team shares a character</h3>
            <p className="mx-auto mt-1.5 max-w-[44ch] text-sm text-ink-2">
              Every team for {activeName} shares a character with your other picks. Turn off Hide teams with repeats to
              see them.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {fitsList.length > 0 && (
              <section aria-label={isEndgame ? "Fits suggested elements" : `Teams for ${activeName}`}>
                {isEndgame && (
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-gold">
                    <span>Fits suggested elements</span>
                    <span className="h-px flex-1 bg-line/50" aria-hidden="true" />
                  </h3>
                )}
                <div className="space-y-3">
                  {fitsList.map((entry) => (
                    <SuggestionCard
                      key={entry.item.archetype.id}
                      entry={entry}
                      isEndgame={isEndgame}
                      lockedId={!isEndgame && activeKey ? characterIdentity(activeKey) : null}
                      savedTeams={props.savedTeams}
                      atTeamCap={atTeamCap}
                      lock={lock}
                      saving={savingId === entry.item.archetype.id}
                      saveBusy={Boolean(savingId)}
                      charById={charById}
                      pickSlotOptions={isEndgame ? props.pickSlotOptions : []}
                      currentPicks={isEndgame ? props.currentPicks : {}}
                      onSwap={handleSwap}
                      onSave={handleSave}
                      savedNotes={savedNotes}
                      onPickSlot={handlePickSlot}
                      onEditFirst={!isEndgame ? props.onEditFirst : undefined}
                    />
                  ))}
                </div>
              </section>
            )}

            {otherList.length > 0 && (
              <section aria-label={`Other ${activeName} teams`}>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-gold">
                  <span>Other {activeName} teams</span>
                  <span className="h-px flex-1 bg-line/50" aria-hidden="true" />
                </h3>
                <div className="space-y-3">
                  {otherList.map((entry) => (
                    <SuggestionCard
                      key={entry.item.archetype.id}
                      entry={entry}
                      isEndgame={isEndgame}
                      savedTeams={props.savedTeams}
                      atTeamCap={atTeamCap}
                      lock={lock}
                      saving={savingId === entry.item.archetype.id}
                      saveBusy={Boolean(savingId)}
                      charById={charById}
                      pickSlotOptions={isEndgame ? props.pickSlotOptions : []}
                      currentPicks={isEndgame ? props.currentPicks : {}}
                      onSwap={handleSwap}
                      onSave={handleSave}
                      savedNotes={savedNotes}
                      onPickSlot={handlePickSlot}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  );
}

interface DecoratedSuggestion {
  item: MatchedEndgameTeam;
  members: ResolvedTeamMember[];
  memberKeys: string[];
  overlaps: SuggestionOverlaps;
}

function SuggestionCard({
  entry,
  isEndgame,
  lockedId = null,
  savedTeams,
  atTeamCap,
  lock,
  saving,
  saveBusy,
  charById,
  pickSlotOptions,
  currentPicks,
  onSwap,
  onSave,
  savedNotes,
  onPickSlot,
  onEditFirst,
}: {
  entry: DecoratedSuggestion;
  isEndgame: boolean;
  /** The "Build around" character, who can't be swapped out */
  lockedId?: string | null;
  savedTeams: SavedTeam[];
  atTeamCap: boolean;
  lock: ReturnType<typeof useOfflineLock>;
  saving: boolean;
  saveBusy: boolean;
  charById: Map<string, EndgameCharacter>;
  pickSlotOptions: EndgamePickSlotOption[];
  currentPicks: Record<string, EndgamePickedTeam>;
  onSwap: (matched: MatchedEndgameTeam, slotIdx: number, nextKey: string) => void;
  onSave: (matched: MatchedEndgameTeam, memberKeys: string[]) => void;
  savedNotes: RefObject<Map<string, HTMLElement>>;
  onPickSlot: (slot: EndgamePickSlotOption, matched: MatchedEndgameTeam, memberKeys: string[]) => void;
  onEditFirst?: (draft: TeamSuggestionDraft, button: HTMLElement) => void;
}) {
  const { item, members, memberKeys, overlaps } = entry;
  const archetype = item.archetype;
  const isSaved = isTeamSaved(memberKeys, savedTeams);
  const needsLeveling = members.some((m) => m.needsLeveling);
  const isPicked = isEndgame && pickSlotOptions.some((s) => isSamePick(currentPicks[s.slotKey], archetype.id, memberKeys));
  const capNoteId = `sugg-cap-${archetype.id}`;
  const showCapNote = atTeamCap && !lock.offline && (!isSaved || !isEndgame);
  const validSource = isKqmSourceUrl(archetype.source);
  const isInfographic = isKqmInfographicUrl(archetype.source);
  const CardHeading = isEndgame ? "h4" : "h3";
  // Keep heading text pure and explain community terms (PHEC, FFXX, Kloverload) in the Term guide row.
  const cardTerms = findCommunityTerms(archetype);

  const renderSaveControl = () => {
    if (saving) {
      return (
        <Button
          type="button"
          size="sm"
          variant={isEndgame ? "outline" : "default"}
          disabled
          className="max-sm:min-h-11"
        >
          Saving…
        </Button>
      );
    }
    if (isSaved) {
      return (
        <span
          ref={(el) => {
            const notes = savedNotes.current;
            if (el) notes.set(archetype.id, el);
            return () => void notes.delete(archetype.id);
          }}
          tabIndex={-1}
          className="inline-flex min-h-9 items-center gap-1 rounded-sm text-xs font-bold text-gold outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11"
        >
          <span aria-hidden="true">✓ </span>Saved to My teams
        </span>
      );
    }
    if (lock.offline) {
      return (
        <Button
          type="button"
          size="sm"
          variant={isEndgame ? "outline" : "default"}
          className="max-sm:min-h-11"
          {...lock.control}
        >
          {isEndgame ? "Save to My teams" : "Save team"}
        </Button>
      );
    }
    if (atTeamCap) {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-disabled="true"
          aria-describedby={capNoteId}
          className="cursor-not-allowed border-dashed border-input bg-muted text-ink-2 hover:bg-muted max-sm:min-h-11"
        >
          {isEndgame ? "Save to My teams" : "Save team"}
        </Button>
      );
    }
    return (
      <Button
        type="button"
        size="sm"
        variant={isEndgame ? "outline" : "default"}
        disabled={saveBusy}
        onClick={() => onSave(item, memberKeys)}
        className="max-sm:min-h-11"
      >
        {isEndgame ? "Save to My teams" : "Save team"}
      </Button>
    );
  };

  return (
    <article
      className={cn(
        "bg-background p-3",
        isPicked ? "border-2 border-gold p-[11px]" : "border border-line",
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <CardHeading className="font-display text-[15px] font-semibold leading-snug tracking-[0.02em] text-foreground">
            {archetype.name}
          </CardHeading>
          {(needsLeveling || overlaps.sentences.length > 0) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {needsLeveling && (
                <span className="inline-flex items-center rounded-[2px] border border-gold bg-card px-1.5 py-0.5 text-xs font-bold text-gold">
                  Needs leveling
                </span>
              )}
              {overlaps.sentences.map((sentence) => (
                <span
                  key={sentence}
                  className="inline-flex items-center rounded-[2px] border border-danger-text bg-card px-1.5 py-0.5 text-xs font-bold text-danger-text"
                >
                  {sentence}
                </span>
              ))}
            </div>
          )}
        </div>
        {validSource && (
          <a
            href={archetype.source}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-gold underline underline-offset-2 hover:text-foreground max-sm:min-h-11"
          >
            <span>{isInfographic ? "KQM infographic" : "KQM guide"}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {members.map((member, slotIdx) => {
          const otherIdsOnCard = new Set(
            members.filter((_, i) => i !== slotIdx).map((m) => characterIdentity(m.key)),
          );
          return (
            <MemberCell
              key={slotIdx}
              member={member}
              repeatCount={overlaps.ids.get(characterIdentity(member.key)) ?? 1}
              locked={characterIdentity(member.key) === lockedId}
              teammateIds={otherIdsOnCard}
              otherPickedIds={overlaps.otherPickedIds}
              charById={charById}
              onSwap={(nextKey) => onSwap(item, slotIdx, nextKey)}
            />
          );
        })}
      </div>

      {members.some(isCustomPick) && (
        <p className="mt-2.5 text-xs text-ink-2">Not every character here is in the KQM guide for this team.</p>
      )}

      <TermGuideRow terms={cardTerms} />

      <div className="mt-3 flex flex-col gap-2 border-t border-line/45 pt-2.5">
        {isEndgame ? (
          pickSlotOptions.length === 2 ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {pickSlotOptions.map((slot) => {
                  const active = isSamePick(currentPicks[slot.slotKey], archetype.id, memberKeys);
                  return (
                    <Button
                      key={slot.slotKey}
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-pressed={active}
                      onClick={() => onPickSlot(slot, item, memberKeys)}
                      className={cn(
                        "max-sm:min-h-11",
                        active && "border-gold bg-gold/15 text-gold hover:bg-accent",
                      )}
                    >
                      {active ? `✓ ${slot.pickedLabel}` : slot.fullLabel}
                    </Button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">{renderSaveControl()}</div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2 max-sm:[&>button]:flex-1">
              {pickSlotOptions[0] && (() => {
                const slot = pickSlotOptions[0];
                const active = isSamePick(currentPicks[slot.slotKey], archetype.id, memberKeys);
                return (
                  <Button
                    type="button"
                    size="sm"
                    variant={active ? "outline" : "default"}
                    aria-pressed={active}
                    onClick={() => onPickSlot(slot, item, memberKeys)}
                    className={cn(
                      "max-sm:min-h-11",
                      active && "border-gold bg-gold/15 text-gold hover:bg-accent",
                    )}
                  >
                    {active ? `✓ ${slot.pickedLabel}` : slot.fullLabel}
                  </Button>
                );
              })()}
              {renderSaveControl()}
            </div>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-2 max-sm:[&>button]:flex-1">
            {renderSaveControl()}
            {lock.offline ? (
              <Button type="button" size="sm" variant="outline" className="max-sm:min-h-11" {...lock.control}>
                Edit first
              </Button>
            ) : atTeamCap ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-disabled="true"
                aria-describedby={capNoteId}
                className="cursor-not-allowed border-dashed border-input bg-muted text-ink-2 hover:bg-muted max-sm:min-h-11"
              >
                Edit first
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saveBusy}
                onClick={(e) => onEditFirst?.({ name: archetype.name, slots: memberKeys }, e.currentTarget)}
                className="max-sm:min-h-11"
              >
                Edit first
              </Button>
            )}
          </div>
        )}

        {showCapNote && (
          <p id={capNoteId} className="text-xs text-ink-2">
            You&apos;ve reached the 20-team limit. Delete a team in My teams to make room.
          </p>
        )}
      </div>
    </article>
  );
}

const SWAP_TEXT_BUTTON =
  "inline-flex min-h-8 items-center rounded-sm px-1.5 text-xs font-semibold text-ink-2 underline decoration-line underline-offset-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center";

function MemberCell({
  member,
  repeatCount,
  locked,
  teammateIds,
  otherPickedIds,
  charById,
  onSwap,
}: {
  member: ResolvedTeamMember;
  /** How many picked teams they'd be on, this one included */
  repeatCount: number;
  /** Can't be swapped even in a flex slot */
  locked: boolean;
  /** Everyone else on the card */
  teammateIds: Set<string>;
  otherPickedIds: Set<string>;
  charById: Map<string, EndgameCharacter>;
  onSwap: (characterKey: string) => void;
}) {
  const [swapOpen, setSwapOpen] = useState(false);
  /** The search of every owned character, instead of the guide's options */
  const [searching, setSearching] = useState(false);
  const otherButtonRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const name = characterPageName(member.key);
  const elClass = ownEntry(ELEMENT_CLASS, member.element) || "";
  const portrait = getCharacterPortrait(member.key);
  const memberId = characterIdentity(member.key);
  const canSwap = member.flexLabel !== null && !locked;
  const custom = isCustomPick(member);
  const guideOptions = member.flexOptions.filter((opt) => !teammateIds.has(characterIdentity(opt.key)));
  // The player's own pick is listed too, under the guide's options.
  const rows = custom ? [...guideOptions, member] : guideOptions;
  const travelerNoElement = charById.get("traveler")?.element === null;

  const swapTo = (key: string) => {
    onSwap(key);
    setSwapOpen(false);
  };

  const inner = (
    <>
      <span
        className={cn(
          "relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-br-[10px] border bg-art",
          rarityEdge(getCharacterRarity(member.key)),
          elClass && [elClass, "el-glow"],
        )}
      >
        <Image
          src={portrait}
          alt=""
          fill
          sizes="52px"
          unoptimized={isSmallIcon(portrait)}
          className="object-cover"
        />
        {elClass && <span aria-hidden="true" className="ornament el-pip absolute left-1 top-1 !h-[7px] !w-[7px] !shadow-none" />}
        {repeatCount > 1 && (
          <>
            <span
              aria-hidden="true"
              className="absolute right-0.5 top-0.5 inline-grid min-w-[18px] place-items-center rounded-[2px] border border-danger-text bg-card px-0.5 text-[11px] font-bold leading-none text-danger-text"
            >
              {repeatCount}×
            </span>
            <span className="sr-only">repeated character</span>
          </>
        )}
        {member.needsLeveling && (
          <>
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 right-0.5 inline-grid min-w-[16px] place-items-center rounded-[2px] border border-gold bg-card px-0.5 text-[11px] font-bold leading-none text-gold"
            >
              !
            </span>
            <span className="sr-only">below level {TEAM_READY_LEVEL}</span>
          </>
        )}
      </span>
      <span className="mt-1 line-clamp-2 break-words text-xs font-bold leading-tight text-foreground">
        {name}
      </span>
      <span className={cn("mt-0.5 text-xs tabular-nums leading-tight", member.needsLeveling ? "font-bold text-gold" : "text-muted-foreground")}>
        Lv. {member.level}
      </span>
      <span className="mt-0.5 break-words text-xs leading-tight text-ink-2">
        {member.flexLabel ?? "Core"}
      </span>
      {custom && (
        <span className="mt-1 max-w-full rounded-[2px] border border-gold px-1 text-[11px] font-bold leading-snug text-gold">
          Your pick
        </span>
      )}
      {canSwap && (
        <span className="mt-1 inline-flex items-center gap-0.5 text-xs font-bold text-gold" aria-hidden="true">
          <ArrowLeftRight className="h-3 w-3" />
          {guideOptions.length > 1 && guideOptions.length}
        </span>
      )}
    </>
  );

  const closeButton = (
    <button type="button" onClick={() => setSwapOpen(false)} className={SWAP_TEXT_BUTTON}>
      Close
    </button>
  );

  if (!canSwap) {
    return (
      <div className="flex min-w-0 flex-col items-center rounded-sm border border-transparent px-1 py-1.5 text-center">
        {inner}
      </div>
    );
  }

  return (
    <Popover
      open={swapOpen}
      onOpenChange={(next) => {
        setSwapOpen(next);
        if (next) setSearching(false);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "press flex min-h-[112px] w-full min-w-0 flex-col items-center rounded-sm border bg-card px-1 py-1.5 text-center transition-colors hover:border-gold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            swapOpen ? "border-gold bg-accent" : "border-line/75",
          )}
        >
          <span className="sr-only">Swap {member.flexLabel}: </span>
          {inner}
          {guideOptions.length > 0 && (
            <span className="sr-only">
              , {guideOptions.length} owned guide {guideOptions.length === 1 ? "option" : "options"}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        collisionPadding={12}
        onEscapeKeyDown={(e) => e.stopPropagation()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const selected =
            listboxRef.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]') ??
            listboxRef.current?.querySelector<HTMLButtonElement>('[role="option"]');
          selected?.focus();
        }}
        aria-label={`Swap ${member.flexLabel}`}
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-y-auto border-gold bg-card p-2.5 shadow-pop"
      >
        {searching ? (
          <>
            <span className="shrink-0 text-xs font-bold text-gold">Swap {member.flexLabel}</span>
            <div className="mb-1 flex shrink-0 items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearching(false);
                  requestAnimationFrame(() => otherButtonRef.current?.focus());
                }}
                className={cn(SWAP_TEXT_BUTTON, "-ml-1.5")}
              >
                <span aria-hidden="true">←&nbsp;</span>Guide options
              </button>
              {closeButton}
            </div>
            <p className="mb-2 shrink-0 text-xs text-ink-2">
              All your characters, including ones the KQM guide doesn&apos;t suggest for this team.
            </p>
            <CharacterGrid
              autoFocus
              value={charById.get(memberId)?.key ?? member.key}
              characterKeys={[...charById.values()].map((c) => c.key)}
              onChoose={swapTo}
              nameOf={characterPageName}
              detailsOf={(key) => {
                const owned = charById.get(characterIdentity(key));
                return owned
                  ? { level: owned.level, low: owned.level < TEAM_READY_LEVEL, element: owned.element }
                  : null;
              }}
              unavailable={(key) => {
                const id = characterIdentity(key);
                if (teammateIds.has(id)) return "On team";
                return id === "traveler" && travelerNoElement ? "No element" : null;
              }}
              searchClassName="max-sm:h-11"
              gridClassName="max-h-[19rem] min-h-28 shrink"
              footer={
                travelerNoElement && (
                  <p className="mt-2 shrink-0 border-t border-line/45 pt-2 text-xs text-ink-2">
                    Pick an element on the{" "}
                    <Link
                      href="/genshin/characters/Traveler"
                      className="font-bold text-gold underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Traveler page
                    </Link>{" "}
                    to choose them here.
                  </p>
                )
              }
            />
          </>
        ) : (
          <>
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <span className="text-xs font-bold text-gold">
                Swap {member.flexLabel}
                {guideOptions.length > 0 && ` (${guideOptions.length} owned)`}
              </span>
              {closeButton}
            </div>
            <div
              ref={listboxRef}
              role="listbox"
              aria-label={`Swap ${member.flexLabel}`}
              onKeyDown={(e) => {
                const buttons = [...(listboxRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
                if (buttons.length === 0) return;
                const currentIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
                let nextIdx = -1;
                if (e.key === "ArrowDown") nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % buttons.length;
                else if (e.key === "ArrowUp") nextIdx = currentIdx < 0 ? buttons.length - 1 : (currentIdx - 1 + buttons.length) % buttons.length;
                else if (e.key === "Home") nextIdx = 0;
                else if (e.key === "End") nextIdx = buttons.length - 1;
                if (nextIdx >= 0) {
                  e.preventDefault();
                  buttons[nextIdx].focus();
                }
              }}
              className="max-h-60 min-h-12 shrink space-y-1 overflow-y-auto"
            >
              {rows.map((opt) => {
                const optId = characterIdentity(opt.key);
                const selected = optId === memberId;
                const optName = characterPageName(opt.key);
                const optEl = ownEntry(ELEMENT_CLASS, charById.get(optId)?.element ?? opt.element) || "";
                const optPortrait = getCharacterPortrait(opt.key);
                const repeats = otherPickedIds.has(optId);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => swapTo(opt.key)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2 rounded-sm border px-2 py-1.5 text-left text-xs transition-colors hover:border-gold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-gold bg-accent font-bold" : "border-line/60 bg-background",
                    )}
                  >
                    <span
                      className={cn(
                        "relative h-[34px] w-[34px] shrink-0 overflow-hidden rounded-br-[6px] border bg-art",
                        rarityEdge(getCharacterRarity(opt.key)),
                        optEl && [optEl, "el-glow"],
                      )}
                    >
                      <Image
                        src={optPortrait}
                        alt=""
                        fill
                        sizes="34px"
                        unoptimized={isSmallIcon(optPortrait)}
                        className="object-cover"
                      />
                      {optEl && <span aria-hidden="true" className="ornament el-pip absolute left-0.5 top-0.5 !h-[6px] !w-[6px] !shadow-none" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-foreground">{optName}</span>
                      <span className="block tabular-nums text-ink-2">
                        Lv. {opt.level}
                        {selected && custom && " · Your pick"}
                        {repeats && (
                          <>
                            {" · "}
                            <span className="font-bold text-danger-text">Repeats</span>
                          </>
                        )}
                        {opt.needsLeveling && " · Under 80"}
                      </span>
                    </span>
                    {selected && (
                      <span aria-hidden="true" className="font-bold text-gold">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              ref={otherButtonRef}
              type="button"
              onClick={() => setSearching(true)}
              className="mt-2 min-h-11 w-full shrink-0 rounded-sm border border-dashed border-input px-2 text-xs font-bold text-gold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              Choose another character…
            </button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
