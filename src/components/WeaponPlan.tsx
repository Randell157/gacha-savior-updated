"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import OfflineNote from "@/components/OfflineNote";
import MaterialList, { MaterialViewToggle, useMaterialView, type ExpRow } from "@/components/MaterialList";
import { CRAFTING_NOTE, PlanSummary } from "@/components/CharacterPlan";
import { LevelTarget } from "@/components/PlanTargets";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useMaterialCosts } from "@/hooks/useMaterialCosts";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";
import {
  WEAPON_EXP_ITEMS,
  findPlannedWeapon,
  maxLevel,
  planWeapon,
  upsertPlan,
  MAX_PLANS,
  type SavedPlan,
} from "@/lib/genshin/materialPlanner";
import type { GoodWeapon } from "@/lib/genshin/types";
import { formatCharacterDisplayName } from "@/lib/utils";

/** The Select's value for unequipped copies (Radix doesn't allow an empty one). */
const UNEQUIPPED = "unequipped";

/** "Held by Furina" or "Unequipped", for picking which copy a plan is for. */
export function copyLabel(location: string | null): string {
  return location ? `Held by ${formatCharacterDisplayName(location)}` : "Unequipped";
}

/** Each holder once, then unequipped copies as one choice (the highest-level one is planned). */
function copyChoices(copies: GoodWeapon[]): (string | null)[] {
  const locations = [...new Set(copies.map((w) => w.location ?? null))];
  return [...locations.filter((l): l is string => l !== null).sort(), ...(locations.includes(null) ? [null] : [])];
}

/**
 * The weapon page's Plan section: a target level for one copy, what it still
 * needs against the last upload, and adding it to the Planner tab.
 */
export default function WeaponPlan({ copies, rarity }: { copies: GoodWeapon[]; rarity: number }) {
  const { data, plans, setPlans } = useGenshinData();
  const { costs, failed } = useMaterialCosts();
  const [view, setView] = useMaterialView();
  const choices = copyChoices(copies);
  const max = maxLevel("weapon", rarity);
  const key = copies[0].key;
  // Start on a copy that's in the planner, else one that isn't at its cap.
  const [location, setLocation] = useState<string | null>(() => {
    const planned = plans.find((p) => p.kind === "weapon" && p.key === key && choices.includes(p.location));
    if (planned?.kind === "weapon") return planned.location;
    // findIndex, since the unequipped choice is null and `find` couldn't tell it from no match.
    const i = choices.findIndex((l) => (findPlannedWeapon(copies, key, l)?.level ?? max) < max);
    return choices[Math.max(i, 0)];
  });
  const weapon = findPlannedWeapon(copies, key, location)!;
  const saved = plans.find((p): p is Extract<SavedPlan, { kind: "weapon" }> => p.kind === "weapon" && p.key === key && p.location === location);
  const [targets, setTargets] = useState<Record<string, number>>({});
  const target = Math.max(targets[location ?? ""] ?? saved?.level ?? max, weapon.level);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useOfflineLock();

  const plan = costs ? planWeapon(costs, rarity, weapon, target, data?.materials ?? {}) : null;
  const inPlanner = !!saved && Math.max(saved.level, weapon.level) === target;
  const full = !saved && plans.length >= MAX_PLANS;

  const addToPlanner = async () => {
    setSaving(true);
    const ok = await setPlans(upsertPlan(plans, { kind: "weapon", key, location, level: target }));
    setSaving(false);
    setStatus(ok ? (saved ? "Plan updated in the Planner tab." : "Added to the Planner tab.") : "Couldn't save the plan. Try again.");
  };

  const exp: ExpRow[] = plan?.exp ? [{ label: "Weapon EXP", line: plan.exp, covers: "ore", icon: WEAPON_EXP_ITEMS[0] }] : [];

  return (
    <section aria-labelledby="plan-heading" className="border border-line bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plan-heading" className="section-title">
            Plan
          </h2>
          <p className="text-sm text-muted-foreground">What this weapon still needs, against your last upload</p>
        </div>
        {inPlanner ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/genshin/planner">
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              In your planner
            </Link>
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={addToPlanner} disabled={full} title={full ? `The planner holds up to ${MAX_PLANS} plans` : undefined} {...lock.control}>
            {saved ? "Update plan" : "Add to planner"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        {choices.length > 1 && (
          <div>
            <label htmlFor="plan-copy" className="mb-1 block text-xs font-semibold text-muted-foreground">
              Copy
            </label>
            <Select value={location ?? UNEQUIPPED} onValueChange={(v) => setLocation(v === UNEQUIPPED ? null : v)}>
              <SelectTrigger id="plan-copy" className="h-8 w-auto min-w-[10rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {choices.map((l) => (
                  <SelectItem key={l ?? UNEQUIPPED} value={l ?? UNEQUIPPED}>
                    {copyLabel(l)} · Lv {findPlannedWeapon(copies, key, l)?.level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <LevelTarget
          id="plan-level"
          current={weapon.level}
          value={target}
          max={max}
          onChange={(level) => setTargets((t) => ({ ...t, [location ?? ""]: level }))}
        />
      </div>

      {(saving || !inPlanner) && <OfflineNote lock={lock}>{saving ? NOT_CONFIRMED : undefined}</OfflineNote>}
      <p role="status" className="mt-2 min-h-[1.25rem] text-sm text-muted-foreground">
        {status}
      </p>

      {failed ? (
        <p className="text-sm text-danger-text">The material costs couldn&apos;t be loaded. Reload the page to try again.</p>
      ) : !plan ? (
        <p className="text-sm text-muted-foreground">{costs ? "There's no cost data for this weapon yet." : "Loading material costs…"}</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-2">
              <PlanSummary plan={plan} />
            </p>
            <MaterialViewToggle value={view} onChange={setView} />
          </div>
          <MaterialList materials={plan.materials} exp={exp} view={view} />
          <p className="mt-4 text-xs text-muted-foreground">
            Counts ascension materials and ore from the game&apos;s costs, {CRAFTING_NOTE}
          </p>
        </>
      )}
    </section>
  );
}
