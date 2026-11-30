"use client";

import { useEffect, useState } from "react";
import type { MaterialBag } from "@/lib/genshin/materialBag";

let cached: MaterialBag | null = null;

/**
 * The Materials tab's groups (`materialBag.json`, about 50 KB), fetched the
 * first time the tab opens rather than with the site's main code. `failed` is
 * set if it couldn't be loaded.
 */
export function useMaterialBag(): { bag: MaterialBag | null; failed: boolean } {
  const [bag, setBag] = useState(cached);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (bag) return;
    let current = true;
    import("@/data/genshin/materialBag.json")
      .then((data) => {
        cached = data.default.items as unknown as MaterialBag;
        if (current) setBag(cached);
      })
      .catch((error) => {
        console.error("Couldn't load the material groups:", error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [bag]);

  return { bag, failed };
}
