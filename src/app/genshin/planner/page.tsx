"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import CharacterPicker from "@/components/CharacterPicker";
import FarmingToday from "@/components/FarmingToday";
import { planLabel, planName, planPicture, rowsFor, type PlanRow as Row } from "@/components/plannerRows";
import GenshinShell from "@/components/GenshinShell";
import MaterialList, { MaterialViewToggle, useMaterialView, type ExpRow } from "@/components/MaterialList";
import OfflineNote from "@/components/OfflineNote";
import PageGuide from "@/components/PageGuide";
import { CRAFTING_NOTE } from "@/components/PlanSummary";
import { CharacterTargets, LevelTarget } from "@/components/PlanTargets";
import RarityIcon from "@/components/RarityIcon";
import RequireAuth from "@/components/RequireAuth";
import ToggleSwitch from "@/components/ToggleSwitch";
import SignedOutBanner, { EmptyList } from "@/components/SignedOutBanner";
import WeaponPicker from "@/components/WeaponPicker";
import { copyLabel } from "@/components/WeaponPlan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useMaterialCosts } from "@/hooks/useMaterialCosts";
import { useOfflineLock, type OfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";
import {
  CHARACTER_EXP_ITEMS,
  WEAPON_EXP_ITEMS,
  characterNow,
  combinePlans,
  craftCount,
  findPlannedWeapon,
  maxLevel,
  isPlanOn,
  planId,
  removePlan,
  setKindOn,
  setPlanOn,
  shortCount,
  targetFrom,
  upsertPlan,
  MAX_PLANS,
  type CharacterTarget,
  type Plan,
  type SavedPlan,
} from "@/lib/genshin/materialPlanner";
import type { GenshinData, GoodWeapon } from "@/lib/genshin/types";
import { getWeaponRarity, weaponHref } from "@/lib/genshin/weapons";
import { characterHref } from "@/lib/genshinCharacters";
import { cn } from "@/lib/utils";

export default function PlannerPage() {
  return (
    <RequireAuth skeleton="rows" signedOut={<SignedOutPlanner />}>
      <Planner />
    </RequireAuth>
  );
}

function SignedOutPlanner() {
  return (
    <GenshinShell title="Planner" panel="ground" actions={<PageGuide page="planner" state="signedOut" canPoint={false} />}>
      <SignedOutBanner>Log in to plan what your characters and weapons still need from your own materials.</SignedOutBanner>
      <EmptyList>Your plans will show up here.</EmptyList>
    </GenshinShell>
  );
}

function Planner() {
  const { data, plans, setPlans, travelerElement } = useGenshinData();
  const { costs, failed } = useMaterialCosts();
  const [view, setView] = useMaterialView();
  const [editing, setEditing] = useState<SavedPlan | null>(null);
  const [status, setStatus] = useState("");
  const addLock = useOfflineLock();
  const planLock = useOfflineLock();
  // Where focus goes back to when the dialog closes, or after a card is removed.
  const addCharacterButton = useRef<HTMLButtonElement>(null);
  const addWeaponButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const restoreFocus = () => {
    const target = returnFocus.current?.isConnected ? returnFocus.current : addCharacterButton.current;
    target?.focus();
  };

  if (!data) {
    return (
      <GenshinShell title="Planner" panel="ground" actions={<PageGuide page="planner" state="empty" canPoint={false} />}>
        <EmptyList>
          Upload your export on the <Link href="/genshin" className="font-bold text-gold underline underline-offset-2">Genshin overview</Link> to
          plan what your characters and weapons still need.
        </EmptyList>
      </GenshinShell>
    );
  }

  const rows = rowsFor(plans, data, costs, travelerElement);
  // Plans switched off keep their cards but leave the totals.
  const live = rows.filter((r): r is Row & { plan: Plan } => r.plan !== null && isPlanOn(r.saved));
  const offCount = plans.filter((p) => !isPlanOn(p)).length;
  const total = combinePlans(
    live.map((r) => r.plan),
    live.map((r) => r.saved.kind),
    data.materials,
    costs ?? undefined
  );
  const exp: ExpRow[] = [
    ...(total.characterExp ? [{ label: "Character EXP", line: total.characterExp, covers: "books", icon: CHARACTER_EXP_ITEMS[0] }] : []),
    ...(total.weaponExp ? [{ label: "Weapon EXP", line: total.weaponExp, covers: "ore", icon: WEAPON_EXP_ITEMS[0] }] : []),
  ];
  const full = plans.length >= MAX_PLANS;
  const isNew = editing !== null && !plans.some((p) => planId(p) === planId(editing));

  const save = async (next: SavedPlan[], message: string) => {
    const ok = await setPlans(next);
    setStatus(ok ? message : "Couldn't save your plans. Try again.");
    return ok;
  };

  const addCharacter = (key: string | null) => {
    const character = key && data.characters.find((c) => c.key === key);
    if (!character) return;
    // Start at level 90 with the talents as they are; the dialog sets the rest.
    returnFocus.current = addCharacterButton.current;
    setEditing({ kind: "character", key: character.key, ...targetFrom(undefined, characterNow(character)) });
  };
  const addWeapon = (weapon: GoodWeapon) => {
    returnFocus.current = addWeaponButton.current;
    setEditing({
      kind: "weapon",
      key: weapon.key,
      location: weapon.location ?? null,
      level: maxLevel("weapon", getWeaponRarity(weapon.key) ?? 5),
    });
  };

  return (
    <GenshinShell
      title="Planner"
      panel="ground"
      actions={<PageGuide page="planner" state="data" canPoint={!full && !addLock.offline} />}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <div data-guide="planner-add" className="inline-flex flex-wrap items-center gap-2">
            <CharacterPicker
              trigger={
                <Button ref={addCharacterButton} type="button" disabled={full} {...addLock.control}>
                  <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Add a character
                </Button>
              }
              value={null}
              characterKeys={data.characters.map((c) => c.key)}
              onChange={addCharacter}
              locked={addLock.offline}
              unavailable={(key) => (plans.some((p) => p.kind === "character" && p.key === key) ? "in your planner" : null)}
            />
            <WeaponPicker
              triggerRef={addWeaponButton}
              weapons={data.weapons}
              disabled={full}
              planned={(w) => plans.some((p) => p.kind === "weapon" && p.key === w.key && p.location === (w.location ?? null))}
              onPick={addWeapon}
              lock={addLock}
            />
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {status || (full ? `The planner holds up to ${MAX_PLANS} plans.` : "")}
          </p>
          <OfflineNote lock={addLock} className="mt-0 basis-full" />
        </div>

        <FarmingToday />

        {plans.length === 0 ? (
          <EmptyList>
            No plans yet. Add a character or weapon here, or use &ldquo;Add to planner&rdquo; on a character&apos;s or
            weapon&apos;s page.
          </EmptyList>
        ) : (
          <>
            <div>
              <KindSwitches
                plans={plans}
                lock={planLock}
                onChange={(kind, on) =>
                  save(
                    setKindOn(plans, kind, on),
                    `${kind === "character" ? "Character" : "Weapon"} plans ${on ? "count again" : "are switched off"}.`
                  )
                }
              />
              <OfflineNote lock={planLock} />
            </div>
            <ul className="grid gap-3 lg:grid-cols-2">
              {rows.map((row) => (
                <PlanCard
                  key={planId(row.saved)}
                  row={row}
                  lock={planLock}
                  onToggle={(on) =>
                    save(
                      setPlanOn(plans, row.saved, on),
                      `${planLabel(row.saved)} ${on ? "counts again" : "is switched off"}.`
                    )
                  }
                  onEdit={(event) => {
                    returnFocus.current = event.currentTarget;
                    setEditing(row.saved);
                  }}
                  onRemove={async () => {
                    await save(removePlan(plans, row.saved), `Removed ${planName(row.saved)} from your planner.`);
                    addCharacterButton.current?.focus();
                  }}
                />
              ))}
            </ul>

            <section aria-labelledby="total-heading" className="border border-line bg-card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="total-heading" className="section-title">
                    Everything still needed
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {offCount === 0
                      ? `All ${live.length} ${live.length === 1 ? "plan" : "plans"} added up`
                      : `${plans.length - offCount} of ${plans.length} plans added up (${offCount} switched off)`}
                    , based on your last upload
                  </p>
                </div>
                <MaterialViewToggle value={view} onChange={setView} />
              </div>
              {failed ? (
                <p className="text-sm text-danger-text">The material costs couldn&apos;t be loaded. Reload the page to try again.</p>
              ) : !costs ? (
                <p className="text-sm text-muted-foreground">Loading material costs…</p>
              ) : (
                <MaterialList materials={total.materials} exp={exp} view={view} />
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Counts ascension, talent and EXP materials from the game&apos;s costs, {CRAFTING_NOTE} Your plans are saved with
                your account.
              </p>
            </section>
          </>
        )}
      </div>

      {editing && (
        <EditPlanDialog
          key={planId(editing)}
          saved={editing}
          data={data}
          isNew={isNew}
          onClose={() => setEditing(null)}
          onCloseFocus={restoreFocus}
          onSave={async (plan) => {
            const ok = await save(
              upsertPlan(plans, plan),
              isNew ? `Added ${planName(plan)} to your planner.` : `Updated ${planName(plan)}'s plan.`
            );
            // Not a dialog opened since: a save can finish long after this one was closed offline.
            if (ok) setEditing((open) => (open === editing ? null : open));
          }}
        />
      )}
    </GenshinShell>
  );
}

const talents = (t: CharacterTarget["talent"]) => `${t.auto} / ${t.skill} / ${t.burst}`;

/** "equipped by Furina" or "unequipped", for the middle of a line. */
function midSentence(location: string | null): string {
  return copyLabel(location).replace("Equipped by", "equipped by").replace("Unequipped", "unequipped");
}

/** "Lv 80 → 90 · Talents 1 / 8 / 1 → 1 / 9 / 9", only the parts that go up. */
function describe(row: Row): string {
  if (row.saved.kind === "character") {
    if (!row.character) return "Not in your latest upload";
    const now = characterNow(row.character);
    const target = targetFrom(row.saved, now);
    const parts = [];
    if (target.level > now.level) parts.push(`Lv ${now.level} → ${target.level}`);
    if (talents(target.talent) !== talents(now.talent)) parts.push(`Talents ${talents(now.talent)} → ${talents(target.talent)}`);
    return parts.join(" · ") || "Already there";
  }
  if (!row.weapon) return `${copyLabel(row.saved.location)}: not in your latest upload`;
  const target = Math.max(row.saved.level, row.weapon.level);
  const holder = midSentence(row.saved.location);
  return target > row.weapon.level ? `Lv ${row.weapon.level} → ${target} · ${holder}` : `Already there · ${holder}`;
}

/**
 * Switches every character plan or every weapon plan on or off (option "1"
 * from `.mockups/plan-toggle.html`). A switch is on when every plan of its
 * kind counts; pressing it with any off turns them all on.
 */
function KindSwitches({
  plans,
  lock,
  onChange,
}: {
  plans: SavedPlan[];
  lock: OfflineLock;
  onChange: (kind: SavedPlan["kind"], on: boolean) => void;
}) {
  const kinds = (["character", "weapon"] as const).filter((kind) => plans.some((p) => p.kind === kind));
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border border-line bg-card px-3.5 py-1 text-sm">
      <span className="text-muted-foreground">Count in the totals:</span>
      {kinds.map((kind) => {
        const total = plans.filter((p) => p.kind === kind).length;
        const on = plans.filter((p) => p.kind === kind && isPlanOn(p)).length;
        return (
          <ToggleSwitch key={kind} lock={lock} checked={on === total} onChange={(checked) => onChange(kind, checked)}>
            {kind === "character" ? "Characters" : "Weapons"}
            <span className="text-xs text-muted-foreground">
              {on} of {total}
            </span>
          </ToggleSwitch>
        );
      })}
    </div>
  );
}

function PlanCard({
  row,
  lock,
  onToggle,
  onEdit,
  onRemove,
}: {
  row: Row;
  lock: OfflineLock;
  onToggle: (on: boolean) => void;
  onEdit: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onRemove: () => void;
}) {
  const name = planName(row.saved);
  const on = isPlanOn(row.saved);
  const isCharacter = row.saved.kind === "character";
  const href = isCharacter ? characterHref(row.saved.key) : weaponHref(row.saved.key);
  const short = row.plan ? shortCount(row.plan) : null;
  const craft = row.plan ? craftCount(row.plan) : 0;
  const missingFromUpload = isCharacter ? !row.character : !row.weapon;
  return (
    // The status and buttons wrap under the name when the card is narrow.
    // A plan that's off is dimmed in place (option "stay" from `.mockups/plan-toggle.html`).
    <li
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-3 border px-3.5 py-3",
        on ? "border-line bg-card" : "border-dashed border-input bg-muted"
      )}
    >
      <div className={cn(!on && "opacity-50 grayscale")}>
        <RarityIcon {...planPicture(row.saved)} size={44} />
      </div>
      <div className={cn("min-w-[9rem] flex-1", !on && "opacity-70")}>
        <Link href={href} className="block truncate font-bold text-foreground hover:text-gold">
          {name}
        </Link>
        <p className="truncate text-xs text-muted-foreground">{describe(row)}</p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {short !== null && !missingFromUpload && (
          <span
            className={
              !on
                ? "whitespace-nowrap text-xs font-semibold text-muted-foreground"
                : short
                  ? "whitespace-nowrap text-xs font-bold text-foreground"
                  : "whitespace-nowrap text-xs font-bold text-gold"
            }
          >
            {on ? "" : "Off · "}
            {short ? (
              <>
                {short} short
                {craft > 0 && <span className={on ? "text-gold" : undefined}> · {craft} to craft</span>}
              </>
            ) : (
              <>
                <span aria-hidden="true">✓ </span>
                {craft > 0 ? `Ready after crafting ${craft}` : "Ready"}
              </>
            )}
          </span>
        )}
        {/* The switch's text is for screen readers; the card already shows the name. */}
        <ToggleSwitch lock={lock} checked={on} onChange={onToggle}>
          <span className="sr-only">Count {planLabel(row.saved)} in the totals</span>
        </ToggleSwitch>
        <div className="flex shrink-0 gap-1">
          {!missingFromUpload && (
            <Button type="button" variant="outline" size="sm" onClick={onEdit} aria-label={`Edit ${name}'s plan`} {...lock.control}>
              Edit
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${name} from your planner`} {...lock.control}>
            Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

/** Setting a plan's targets, for a new plan or an existing one. */
function EditPlanDialog({
  saved,
  data,
  isNew,
  onClose,
  onCloseFocus,
  onSave,
}: {
  saved: SavedPlan;
  data: GenshinData;
  isNew: boolean;
  onClose: () => void;
  /** Puts focus back where it was before the dialog opened */
  onCloseFocus: () => void;
  onSave: (plan: SavedPlan) => Promise<void>;
}) {
  const character = saved.kind === "character" ? data.characters.find((c) => c.key === saved.key) : undefined;
  const weapon = saved.kind === "weapon" ? findPlannedWeapon(data.weapons, saved.key, saved.location) : undefined;
  const now = character ? characterNow(character) : null;
  const [target, setTarget] = useState<CharacterTarget | null>(() => (now ? targetFrom(saved, now) : null));
  const max = maxLevel("weapon", getWeaponRarity(saved.key) ?? 5);
  const [level, setLevel] = useState(() => Math.max(saved.level, weapon?.level ?? 1));
  const [saving, setSaving] = useState(false);
  const lock = useOfflineLock();
  const name = planName(saved);

  const submit = async () => {
    setSaving(true);
    await onSave(
      saved.kind === "character" && target
        ? { kind: "character", key: saved.key, ...target }
        : { ...saved, level }
    );
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-2xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocus();
        }}
      >
        <DialogTitle>{isNew ? `Plan for ${name}` : `Edit ${name}'s plan`}</DialogTitle>
        <DialogDescription>
          {saved.kind === "character"
            ? "Pick the level and talent levels to aim for."
            : `Pick the level to aim for (${midSentence(saved.location)}).`}
        </DialogDescription>
        {now && target ? (
          <CharacterTargets idPrefix="edit" now={now} value={target} onChange={setTarget} />
        ) : weapon ? (
          <div className="border border-line bg-background p-3">
            <LevelTarget id="edit-level" current={weapon.level} value={level} max={max} onChange={setLevel} />
          </div>
        ) : null}
        <OfflineNote lock={lock}>{saving ? NOT_CONFIRMED : undefined}</OfflineNote>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={saving && !lock.offline} {...lock.control}>
            {saving && !lock.offline ? "Saving…" : isNew ? "Add to planner" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
