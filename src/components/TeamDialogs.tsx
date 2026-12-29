"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import CharacterPicker from "@/components/CharacterPicker";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import OfflineNote from "@/components/OfflineNote";
import Segmented from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { getCharacterDetails, isTraveler } from "@/lib/genshin/characterDetails";
import { ownedCharacterKey } from "@/lib/genshin/equipment";
import {
  characterIdentity,
  cleanName,
  LINEUP_NAME_MAX,
  LINEUP_TEAM_COUNT,
  TEAM_NAME_MAX,
  TEAM_SIZE,
  type LineupMode,
  type SavedLineup,
  type SavedTeam,
} from "@/lib/genshin/teams";
import { characterPageName, getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn, ownEntry } from "@/lib/utils";

const CLEAR_VALUE = "__clear__";

const LINEUP_SLOT_LABELS: Record<LineupMode, readonly string[]> = {
  abyss: ["First half", "Second half"],
  stygian: ["Boss 1", "Boss 2", "Boss 3"],
};

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function TeamEditorDialog({
  open,
  onOpenChange,
  initial,
  prefill = null,
  characterKeys,
  travelerElement,
  onSave,
  onCloseFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Team being edited, or null when creating a new team */
  initial: SavedTeam | null;
  /** Optional starting name and slots when prefilling a new team from a KQM suggestion */
  prefill?: { name: string; slots: (string | null)[] } | null;
  characterKeys: string[];
  travelerElement: string | null;
  onSave: (team: SavedTeam) => Promise<boolean>;
  onCloseFocus: () => void;
}) {
  const [saving, setSaving] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="max-h-[90dvh] max-w-[540px] overflow-y-auto"
        onEscapeKeyDown={(e) => {
          if (saving) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (saving) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onCloseFocus();
        }}
      >
        {open && (
          <TeamEditorForm
            key={initial?.id ?? (prefill ? `prefill-${prefill.name}-${prefill.slots.join(",")}` : "new-team")}
            initial={initial}
            prefill={prefill}
            characterKeys={characterKeys}
            travelerElement={travelerElement}
            saving={saving}
            setSaving={setSaving}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TeamEditorForm({
  initial,
  prefill,
  characterKeys,
  travelerElement,
  saving,
  setSaving,
  onClose,
  onSave,
}: {
  initial: SavedTeam | null;
  prefill: { name: string; slots: (string | null)[] } | null;
  characterKeys: string[];
  travelerElement: string | null;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
  onSave: (team: SavedTeam) => Promise<boolean>;
}) {
  const lock = useOfflineLock();
  const [name, setName] = useState(initial?.name ?? prefill?.name ?? "");
  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const source = initial?.slots ?? prefill?.slots;
    return source
      ? Array.from({ length: TEAM_SIZE }, (_, i) => source[i] ?? null)
      : Array(TEAM_SIZE).fill(null);
  });
  const [error, setError] = useState("");

  const setSlot = (index: number, value: string | null) => {
    setError("");
    setSlots((prev) => prev.map((k, i) => (i === index ? value : k)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline || saving) return;
    const cleaned = cleanName(name, TEAM_NAME_MAX);
    if (!cleaned) {
      setError("Enter a team name.");
      return;
    }
    if (!slots.some((s) => s !== null)) {
      setError("Choose at least one character.");
      return;
    }
    setSaving(true);
    setError("");
    const ok = await onSave({
      id: initial?.id ?? makeId("team"),
      name: cleaned,
      slots,
    });
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError("Couldn't save your team. Check your connection and try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="font-display">{initial ? "Edit team" : "New team"}</DialogTitle>
        <DialogDescription>
          Name your team and choose up to 4 characters from your latest upload.
        </DialogDescription>
      </DialogHeader>

      <div>
        <label htmlFor="team-name-input" className="mb-1.5 block text-xs font-bold text-muted-foreground">
          Team name
        </label>
        <Input
          id="team-name-input"
          value={name}
          maxLength={TEAM_NAME_MAX}
          disabled={saving}
          placeholder="e.g., Neuvillette Hypercarry"
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError("");
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {slots.map((slotKey, index) => {
          const resolved = slotKey ? ownedCharacterKey(slotKey, characterKeys) : null;
          const owned = resolved !== null && characterKeys.includes(resolved);
          const display = resolved ? characterPageName(resolved) : null;
          const element = resolved
            ? isTraveler(resolved)
              ? travelerElement
              : (getCharacterDetails(resolved)?.element ?? null)
            : null;
          const elClass = element ? ownEntry(ELEMENT_CLASS, element) : undefined;
          const portrait = resolved ? getCharacterPortrait(resolved) : null;
          const rarity = resolved ? getCharacterRarity(resolved) : undefined;

          return (
            <div
              key={index}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-sm border bg-background p-2 text-center",
                slotKey ? "border-input" : "min-h-[132px] justify-center border-dashed border-input"
              )}
            >
              {slotKey && portrait ? (
                <>
                  <div
                    className={cn(
                      "relative h-12 w-12 overflow-hidden rounded-br-[8px] border bg-art",
                      rarityEdge(rarity),
                      elClass && [elClass, "el-glow"]
                    )}
                  >
                    <Image
                      src={portrait}
                      alt=""
                      fill
                      sizes="48px"
                      unoptimized={isSmallIcon(portrait)}
                      className="object-cover"
                    />
                    {elClass && <span aria-hidden="true" className="el-pip absolute left-1 top-1" />}
                  </div>
                  <span className="line-clamp-2 text-xs font-bold leading-tight text-foreground">
                    {display}
                    {!owned && <span className="block text-[10.5px] font-semibold text-danger-text">Missing</span>}
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">Slot {index + 1}</span>
              )}

              <CharacterPicker
                value={owned ? resolved : null}
                characterKeys={characterKeys}
                onChange={(next) => setSlot(index, next)}
                locked={lock.offline || saving}
                clearLabel="Clear slot"
                unavailable={(candidateKey) => {
                  const candId = characterIdentity(candidateKey);
                  const heldBy = slots.findIndex(
                    (k, i) => k !== null && i !== index && characterIdentity(k) === candId
                  );
                  return heldBy >= 0 ? `in slot ${heldBy + 1}` : null;
                }}
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={
                      slotKey ? `Change character in slot ${index + 1}` : `Choose character for slot ${index + 1}`
                    }
                    disabled={saving}
                    {...lock.control}
                    className="h-8 w-full text-xs"
                  >
                    {slotKey ? "Change" : "Choose"}
                  </Button>
                }
              />

              {slotKey && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setSlot(index, null)}
                  aria-label={`Clear slot ${index + 1}`}
                  className="text-[11.5px] font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...lock.link}
                >
                  Clear slot
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Characters already on this team are grayed out. The Traveler counts once, whatever the element.
      </p>

      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-text">
          {error}
        </p>
      )}
      <OfflineNote lock={lock} />

      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving} {...lock.control}>
          {saving ? "Saving…" : "Save team"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function LineupEditorDialog({
  open,
  onOpenChange,
  initial,
  teams,
  onSave,
  onCloseFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: SavedLineup | null;
  teams: SavedTeam[];
  onSave: (lineup: SavedLineup) => Promise<boolean>;
  onCloseFocus: () => void;
}) {
  const [saving, setSaving] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="max-h-[90dvh] max-w-[540px] overflow-y-auto"
        onEscapeKeyDown={(e) => {
          if (saving) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (saving) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onCloseFocus();
        }}
      >
        {open && (
          <LineupEditorForm
            key={initial?.id ?? "new-lineup"}
            initial={initial}
            teams={teams}
            saving={saving}
            setSaving={setSaving}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LineupEditorForm({
  initial,
  teams,
  saving,
  setSaving,
  onClose,
  onSave,
}: {
  initial: SavedLineup | null;
  teams: SavedTeam[];
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
  onSave: (lineup: SavedLineup) => Promise<boolean>;
}) {
  const lock = useOfflineLock();
  const [name, setName] = useState(initial?.name ?? "");
  const [mode, setMode] = useState<LineupMode>(initial?.mode ?? "abyss");
  // Keep 3 slots internally so switching Stygian -> Abyss -> Stygian before saving doesn't lose Boss 3,
  // while clearing Boss 3 if that same team is picked in First half / Second half so duplicates can't form.
  const [teamIds, setTeamIds] = useState<(string | null)[]>(() => [
    initial?.teamIds[0] ?? null,
    initial?.teamIds[1] ?? null,
    initial?.teamIds[2] ?? null,
  ]);
  const [error, setError] = useState("");

  const count = LINEUP_TEAM_COUNT[mode];
  const labels = LINEUP_SLOT_LABELS[mode];
  const droppedThirdTeam =
    mode === "abyss" && teamIds[2] ? teams.find((t) => t.id === teamIds[2]) ?? null : null;

  const setSlot = (index: number, value: string) => {
    setError("");
    const next = value === CLEAR_VALUE ? null : value;
    setTeamIds((prev) =>
      prev.map((id, i) => {
        if (i === index) return next;
        // Clear any hidden or other slot holding the same team so switching back to Stygian never duplicates.
        if (next !== null && id === next) return null;
        return id;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline || saving) return;
    const cleaned = cleanName(name, LINEUP_NAME_MAX);
    if (!cleaned) {
      setError("Enter a lineup name.");
      return;
    }
    const seen = new Set<string>();
    const activeIds = teamIds.slice(0, count).map((id) => {
      if (!id || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
    if (!activeIds.some((id) => id !== null)) {
      setError("Pick at least one team.");
      return;
    }
    setSaving(true);
    setError("");
    const ok = await onSave({
      id: initial?.id ?? makeId("lineup"),
      name: cleaned,
      mode,
      teamIds: activeIds,
    });
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setError("Couldn't save your lineup. Check your connection and try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="font-display">{initial ? "Edit lineup" : "New lineup"}</DialogTitle>
        <DialogDescription>Group saved teams for Spiral Abyss or Stygian Onslaught.</DialogDescription>
      </DialogHeader>

      <div>
        <label htmlFor="lineup-name-input" className="mb-1.5 block text-xs font-bold text-muted-foreground">
          Lineup name
        </label>
        <Input
          id="lineup-name-input"
          value={name}
          maxLength={LINEUP_NAME_MAX}
          disabled={saving}
          placeholder="e.g., Floor 12 clear"
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError("");
          }}
        />
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-muted-foreground">Mode</span>
        <Segmented
          label="Mode"
          value={mode}
          onChange={(next) => {
            if (saving) return;
            setMode(next);
            if (error) setError("");
          }}
          className="max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>button]:min-h-11 max-sm:[&>button]:justify-center max-sm:[&>button]:px-2 max-sm:[&>button]:text-center max-sm:[&>button]:text-xs"
          options={[
            { value: "abyss", label: "Spiral Abyss (2 teams)" },
            { value: "stygian", label: "Stygian Onslaught (3 teams)" },
          ]}
        />
        {droppedThirdTeam && (
          <p className="mt-2 text-xs font-semibold text-gold">
            Switching to Spiral Abyss drops Boss 3 (&ldquo;{droppedThirdTeam.name}&rdquo;).
          </p>
        )}
      </div>

      <div className="space-y-3">
        {Array.from({ length: count }, (_, index) => {
          const current = teamIds[index];
          return (
            <div key={index}>
              <label
                htmlFor={`lineup-slot-${index}`}
                className="mb-1.5 block text-xs font-bold text-muted-foreground"
              >
                {labels[index]}
              </label>
              <Select
                value={current ?? CLEAR_VALUE}
                onValueChange={(v) => setSlot(index, v)}
                disabled={saving}
              >
                <SelectTrigger id={`lineup-slot-${index}`} {...lock.control}>
                  <SelectValue placeholder="Choose a team…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CLEAR_VALUE}>
                    {current ? "Clear slot" : "Choose a team…"}
                  </SelectItem>
                  {teams.map((team) => {
                    const usedIn = teamIds
                      .slice(0, count)
                      .findIndex((id, i) => i !== index && id === team.id);
                    return (
                      <SelectItem key={team.id} value={team.id} disabled={usedIn >= 0}>
                        {usedIn >= 0 ? `${team.name} (in ${labels[usedIn]})` : team.name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Teams used in another slot are grayed out. The card flags characters on more than one team.
      </p>

      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-text">
          {error}
        </p>
      )}
      <OfflineNote lock={lock} />

      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving} {...lock.control}>
          {saving ? "Saving…" : "Save lineup"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export interface DeleteTargetSnapshot {
  key: string;
  title: string;
  description: string;
  confirmLabel: string;
}

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  target,
  onConfirm,
  onAfterDeleteFocus,
  onCancelFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Frozen snapshot of what's being deleted so title/description stay steady during Deleting… and close animation */
  target: DeleteTargetSnapshot | null;
  onConfirm: () => Promise<boolean>;
  onAfterDeleteFocus: () => void;
  onCancelFocus: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const deleted = useRef(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (deleting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="max-w-md"
        onEscapeKeyDown={(e) => {
          if (deleting) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (deleting) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (deleted.current) {
            deleted.current = false;
            onAfterDeleteFocus();
          } else {
            onCancelFocus();
          }
        }}
      >
        {target && (
          <DeleteConfirmBody
            key={`${target.key}-${open}`}
            target={target}
            deleting={deleting}
            setDeleting={setDeleting}
            onConfirm={async () => {
              const ok = await onConfirm();
              if (ok) {
                deleted.current = true;
                onOpenChange(false);
              }
              return ok;
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function DeleteConfirmBody({
  target,
  deleting,
  setDeleting,
  onConfirm,
  onCancel,
}: {
  target: DeleteTargetSnapshot;
  deleting: boolean;
  setDeleting: (deleting: boolean) => void;
  onConfirm: () => Promise<boolean>;
  onCancel: () => void;
}) {
  const lock = useOfflineLock();
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    if (lock.offline || deleting) return;
    setDeleting(true);
    setError("");
    const ok = await onConfirm();
    setDeleting(false);
    if (!ok) {
      setError("Couldn't save your changes. Check your connection and try again.");
    }
  };

  return (
    <>
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="font-display">{target.title}</DialogTitle>
        <DialogDescription className="text-ink-2">{target.description}</DialogDescription>
      </DialogHeader>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-text">
          {error}
        </p>
      )}
      <OfflineNote lock={lock} />
      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" disabled={deleting} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={deleting}
          onClick={handleConfirm}
          {...lock.control}
        >
          {deleting ? "Deleting…" : target.confirmLabel}
        </Button>
      </DialogFooter>
    </>
  );
}
