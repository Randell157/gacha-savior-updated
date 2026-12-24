"use client";

import { lazyFile, useLazyFile } from "@/hooks/useLazyFile";
import type { MaterialCosts } from "@/lib/genshin/materialPlanner";

const COSTS = lazyFile(
  async () => (await import("@/data/genshin/materialCosts.json")).default as unknown as MaterialCosts,
  "Couldn't load material costs:"
);

/**
 * The planner's material costs (`materialCosts.json`, about 157 KB), fetched the
 * first time a plan is shown rather than with the site's main code. `failed`
 * is set if it couldn't be loaded. With `enabled` false it waits (the overview's
 * farming list, until there are plans).
 */
export function useMaterialCosts(enabled = true): { costs: MaterialCosts | null; failed: boolean } {
  const { file, failed } = useLazyFile(COSTS, enabled);
  return { costs: file, failed };
}
