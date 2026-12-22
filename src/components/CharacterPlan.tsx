"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import OfflineNote from "@/components/OfflineNote";
import MaterialList, { MaterialViewToggle, useMaterialView, type ExpRow } from "@/components/MaterialList";
import { CharacterTargets } from "@/components/PlanTargets";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useMaterialCosts } from "@/hooks/useMaterialCosts";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";
import { isTraveler } from "@/lib/genshin/characterDetails";
import {
  CHARACTER_EXP_ITEMS,
  planCharacter,
  upsertPlan,
  MAX_PLANS,
  type CharacterTarget,
  type Plan,
  type SavedPlan,
} from "@/lib/genshin/materialPlanner";
import type { GoodCharacter } from "@/lib/genshin/types";

const ONE = { auto: 1, skill: 1, burst: 1 };

/** Where a character is now, as a target the planner can start from. */
export function characterNow(character: GoodCharacter): CharacterTarget {
  return { level: character.level, talent: character.talent ?? ONE };
}

/** A saved target, raised to where the character is now if an upload passed it. */
export function targetFrom(saved: SavedPlan | undefined, now: CharacterTarget): CharacterTarget {
  if (!saved || saved.kind !== "character") return { level: 90, talent: { ...now.talent } };
  return {
    level: Math.max(saved.level, now.level),
    talent: {
      auto: Math.max(saved.talent.auto, now.talent.auto),
      skill: Math.max(saved.talent.skill, now.talent.skill),
      burst: Math.max(saved.talent.burst, now.talent.burst),
    },
  };
}

/**
 * How many materials (and EXP) a plan is still short of once crafting from
 * lower tiers is counted, leaving out any the export doesn't list (Irminsul's Mora).
 */
export function shortCount(plan: Plan): number {
  return plan.materials.filter((line) => line.have !== null && line.missing > 0).length + (plan.exp?.missing ? 1 : 0);
}

/** How many materials crafting from lower tiers fully covers. */
export function craftCount(plan: Plan): number {
  return plan.materials.filter((line) => line.have !== null && line.missing === 0 && line.craft > 0).length;
}

/** The sentence above a plan's materials: what's still short, and what crafting covers. */
export function PlanSummary({ plan }: { plan: Plan }) {
  if (plan.materials.length === 0 && !plan.exp) return null;
  const short = shortCount(plan);
  const craft = craftCount(plan);
  const materials = (count: number) => `${count} ${count === 1 ? "material" : "materials"}`;
  if (!short && !craft) return <span className="font-semibold text-gold">You have everything this needs.</span>;
  if (!short) {
    return (
      <span className="font-semibold text-gold">
        You have everything this needs once you craft {materials(craft)} from lower tiers.
      </span>
    );
  }
  return (
    <>
      <span className="font-semibold text-foreground">{materials(short)}</span> still short.
      {craft > 0 && (
        <>
          {" "}
          <span className="font-semibold text-gold">You can craft {craft} more from lower tiers.</span>
        </>
      )}
    </>
  );
}

/** What the planner counts, under each plan's materials. */
export const CRAFTING_NOTE =
  "and crafting at the Alchemy bench (3 of one tier make 1 of the next; the Mora that crafting costs isn't counted). It doesn't count resin or days.";

const sameTarget = (a: CharacterTarget, b: CharacterTarget) =>
  a.level === b.level && a.talent.auto === b.talent.auto && a.talent.skill === b.talent.skill && a.talent.burst === b.talent.burst;

/**
 * The character page's Plan section: pick a target level and talent levels,
 * see what's still needed against the last upload, and add it to the Planner tab.
 */
export default function CharacterPlan({ character, name }: { character: GoodCharacter; name: string }) {
  const { data, travelerElement, plans, setPlans } = useGenshinData();
  const { costs, failed } = useMaterialCosts();
  const [view, setView] = useMaterialView();
  const now = characterNow(character);
  const saved = plans.find((p) => p.kind === "character" && p.key === character.key);
  const [target, setTarget] = useState(() => targetFrom(saved, now));
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useOfflineLock();

  const plan = costs ? planCharacter(costs, { ...character }, target, data?.materials ?? {}, travelerElement) : null;
  const savedTarget = saved?.kind === "character" ? targetFrom(saved, now) : null;
  const inPlanner = !!savedTarget && sameTarget(savedTarget, target);
  const full = !saved && plans.length >= MAX_PLANS;

  const addToPlanner = async () => {
    setSaving(true);
    const ok = await setPlans(upsertPlan(plans, { kind: "character", key: character.key, ...target }));
    setSaving(false);
    setStatus(ok ? (saved ? "Plan updated in the Planner tab." : "Added to the Planner tab.") : "Couldn't save the plan. Try again.");
  };

  const exp: ExpRow[] = plan?.exp ? [{ label: "Character EXP", line: plan.exp, covers: "books", icon: CHARACTER_EXP_ITEMS[0] }] : [];

  return (
    <section aria-labelledby="plan-heading" className="border border-line bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plan-heading" className="section-title">
            Plan
          </h2>
          <p className="text-sm text-muted-foreground">What {name} still needs, against your last upload</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
      </div>

      <CharacterTargets idPrefix="plan" now={now} value={target} onChange={setTarget} />

      {(saving || !inPlanner) && <OfflineNote lock={lock}>{saving ? NOT_CONFIRMED : undefined}</OfflineNote>}
      <p role="status" className="mt-2 min-h-[1.25rem] text-sm text-muted-foreground">
        {status}
      </p>

      {isTraveler(character.key) && !travelerElement && (
        <p className="mb-3 text-sm text-muted-foreground">
          Choose the Traveler&apos;s element above to count talent materials.
        </p>
      )}

      {failed ? (
        <p className="text-sm text-danger-text">The material costs couldn&apos;t be loaded. Reload the page to try again.</p>
      ) : !plan ? (
        <p className="text-sm text-muted-foreground">{costs ? "There's no cost data for this character yet." : "Loading material costs…"}</p>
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
            Counts ascension, talent and EXP materials from the game&apos;s costs, {CRAFTING_NOTE}
          </p>
        </>
      )}
    </section>
  );
}
