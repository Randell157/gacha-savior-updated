"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { loadHtmlToImage, loadQuickSearch } from "@/lib/laterParts";
import { openLinkOffline } from "@/lib/offlineNavigation";
import { removeServiceWorker } from "@/lib/savedPages";

/** Set for each build in next.config.mjs, so every deploy registers a new worker. */
const BUILD = process.env.SITE_BUILD ?? "none";
const PRODUCTION = process.env.NODE_ENV === "production";

/**
 * Asks the worker to keep this page and the files it has loaded. Needed because
 * moving between pages loads no HTML, and because the first visit's files came
 * before the worker was there.
 */
async function savePage(path: string) {
  // The page it's shown instead of is the one worth keeping.
  if (path === "/offline") return;
  const registration = await navigator.serviceWorker.ready;
  registration.active?.postMessage({
    type: "save-page",
    path,
    assets: performance.getEntriesByType("resource").map((entry) => entry.name),
  });
}

/** Loads the parts that only load on a press, so they work if the connection goes first. */
function loadLaterParts() {
  loadQuickSearch().catch(() => {});
  loadHtmlToImage().catch(() => {});
}

/**
 * Registers public/sw.js in production builds, and removes it anywhere else.
 * Mounted once, in the root layout.
 */
export default function ServiceWorker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (!PRODUCTION) {
      void removeServiceWorker();
      return;
    }
    // The browser lists 250 files by default; the roster alone has more.
    performance.setResourceTimingBufferSize?.(1000);
    navigator.serviceWorker
      .register(`/sw.js?v=${BUILD}`, { scope: "/", updateViaCache: "none" })
      .catch((error) => {
        // Offline, the saved page still runs this; the worker it has stays.
        if (navigator.onLine) console.error("Registering the service worker failed:", error);
      });
    // A new worker starts with nothing saved, so it's told about the page on screen.
    const onNewWorker = () => {
      void savePage(window.location.pathname);
      if (navigator.onLine) loadLaterParts();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onNewWorker);
    document.addEventListener("click", openLinkOffline, true);
    const idle = setTimeout(() => {
      if (navigator.serviceWorker.controller && navigator.onLine) loadLaterParts();
    }, 3000);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onNewWorker);
      document.removeEventListener("click", openLinkOffline, true);
      clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (PRODUCTION && "serviceWorker" in navigator) void savePage(pathname);
  }, [pathname]);

  return null;
}
