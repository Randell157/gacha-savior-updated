"use client";

import { lazyFile, useLazyFile } from "@/hooks/useLazyFile";
import type { MaterialBag } from "@/lib/genshin/materialBag";

const BAG = lazyFile(
  async () => (await import("@/data/genshin/materialBag.json")).default.items as unknown as MaterialBag,
  "Couldn't load the material groups:"
);

/**
 * The Materials tab's groups (`materialBag.json`, about 50 KB), fetched the
 * first time the tab opens rather than with the site's main code. `failed` is
 * set if it couldn't be loaded.
 */
export function useMaterialBag(): { bag: MaterialBag | null; failed: boolean } {
  const { file, failed } = useLazyFile(BAG);
  return { bag: file, failed };
}
